import assert from 'node:assert/strict';
import { mkdtemp, rm, mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const artifactsDir = path.join(root, 'test-results', 'e2e');
const fixtureDir = path.join(root, 'tests', 'fixtures');
const edgePath =
  process.env.EDGE_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

if (!existsSync(path.join(dist, 'manifest.json'))) {
  throw new Error('没有找到 dist/manifest.json，请先运行 pnpm build');
}
await mkdir(artifactsDir, { recursive: true });

const userDataDir = await mkdtemp(path.join(tmpdir(), 'bingnewpage-e2e-'));
const context = await chromium.launchPersistentContext(userDataDir, {
  executablePath: edgePath,
  headless: true,
  viewport: { width: 1440, height: 900 },
  locale: 'zh-CN',
  colorScheme: 'light',
  acceptDownloads: true,
  args: [
    `--disable-extensions-except=${dist}`,
    `--load-extension=${dist}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-features=msEdgeFirstRunExperience',
  ],
});

const runtimeErrors = [];
let page;
let passed = 0;

async function step(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    console.error(`  ✗ ${name}`);
    if (page) {
      try {
        await page.screenshot({
          path: path.join(artifactsDir, `failure-${Date.now()}.png`),
        });
      } catch {
        // 忽略失败时的截图错误。
      }
    }
    throw error;
  }
}

function attachErrorListeners(target) {
  target.on('pageerror', (error) => {
    // Edge 会在我们 stub 的 bing.com 页面注入自己的脚本并抛出 _G 错误，与本扩展无关。
    if (!target.url().startsWith('chrome-extension://')) {
      return;
    }
    console.error(`  [pageerror] ${error.message}\n${error.stack ?? ''}`);
    runtimeErrors.push(`pageerror: ${error.message}`);
  });
  target.on('console', (message) => {
    if (message.type() === 'error' && target.url().startsWith('chrome-extension://')) {
      console.error(`  [console.error] ${message.text()}`);
      runtimeErrors.push(`console: ${message.text()}`);
    }
  });
}

async function getStorage() {
  return page.evaluate(() => chrome.storage.local.get(['settings', 'shortcuts']));
}

async function waitForStorage(check, description, timeout = 5000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    last = await getStorage();
    if (check(last)) {
      return last;
    }
    await page.waitForTimeout(60);
  }
  throw new Error(`等待本地存储超时：${description}；最后的值：${JSON.stringify(last)}`);
}

const panelLocator = () => page.getByRole('dialog', { name: '自定义新标签页' });

async function openPanel() {
  await page.locator('.customize-button').click();
  const panel = panelLocator();
  await panel.waitFor({ state: 'visible' });
  return panel;
}

async function closePanel() {
  await page.keyboard.press('Escape');
  await panelLocator().waitFor({ state: 'detached' });
}

async function selectPanelTab(panel, name) {
  await panel.getByRole('tab', { name, exact: true }).click();
}

async function addShortcutViaDialog(name, url) {
  await page.locator('.shortcut--add').click();
  const dialog = page.getByRole('dialog', { name: '添加快捷方式' });
  await dialog.waitFor({ state: 'visible' });
  await dialog.locator('#shortcut-title-input').fill(name);
  await dialog.locator('#shortcut-url-input').fill(url);
  await dialog.getByRole('button', { name: '添加', exact: true }).click();
  await dialog.waitFor({ state: 'detached' });
}

try {
  let [worker] = context.serviceWorkers();
  if (!worker) {
    worker = await context.waitForEvent('serviceworker', { timeout: 15000 }).catch(() => null);
  }
  assert.ok(worker, '扩展的 service worker 应已启动');
  const extensionId = new URL(worker.url()).host;
  const newtabUrl = `chrome-extension://${extensionId}/newtab.html`;
  console.log(`Edge ${context.browser()?.version() ?? ''}，扩展 ${extensionId}`);

  // 搜索跳转用本地响应验证 URL，不依赖外网搜索结果页面。
  await context.route('https://www.bing.com/search**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><html><head><title>Bing 搜索结果</title></head><body>stub search</body></html>',
    }),
  );
  await context.route('https://example.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><html><head><title>Example</title></head><body>stub example</body></html>',
    }),
  );

  page = await context.newPage();
  attachErrorListeners(page);
  const httpRequests = [];
  page.on('request', (request) => {
    if (/^https?:/i.test(request.url())) {
      httpRequests.push(request.url());
    }
  });

  console.log('\n初始页面');
  await step('默认主页加载完成并自动聚焦搜索框', async () => {
    await page.goto(newtabUrl);
    await page.locator('.page').waitFor({ state: 'visible' });
    await page.waitForFunction(
      () => document.activeElement === document.querySelector('.search__input'),
    );
    assert.equal(await page.title(), '新标签页');
    assert.equal(await page.locator('.bing-logo').getAttribute('aria-label'), 'Bing');
    assert.equal(
      await page.locator('.search__input').getAttribute('placeholder'),
      '在 Bing 上搜索，或输入网址…',
    );
    assert.equal(await page.locator('.shortcut').count(), 2); // Bing + 添加快捷方式
    assert.equal(
      await page.getByRole('link', { name: 'Bing' }).getAttribute('href'),
      'https://www.bing.com/',
    );
    assert.equal(await page.getByRole('button', { name: '添加快捷方式' }).count(), 1);
    assert.equal(await page.locator('.customize-button').textContent(), '自定义新标签页');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
    const stored = await getStorage();
    assert.equal(stored.settings, undefined); // 初始状态由默认值提供，尚未写入多余数据
    await page.waitForTimeout(400);
  });

  await step('Chrome 式布局：居中、留白、无横向溢出、默认背景零外部请求', async () => {
    const layout = await page.evaluate(() => {
      const rect = (selector) => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const r = element.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height, bottom: r.bottom, right: r.right };
      };
      return {
        viewport: { width: window.innerWidth, height: window.innerHeight },
        doc: {
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
        },
        logo: rect('.bing-logo'),
        search: rect('.search'),
        shortcuts: rect('.shortcut-grid'),
        customize: rect('.customize-button'),
        pageBackground: getComputedStyle(document.querySelector('.page')).backgroundColor,
        bodyText: document.body.innerText,
      };
    });
    assert.equal(layout.doc.scrollWidth, layout.viewport.width);
    assert.equal(layout.pageBackground, 'rgb(255, 255, 255)');
    assert.ok(Math.abs(layout.logo.x + layout.logo.width / 2 - layout.viewport.width / 2) < 2);
    assert.ok(Math.abs(layout.search.x + layout.search.width / 2 - layout.viewport.width / 2) < 2);
    assert.ok(Math.abs(layout.search.width - 584) < 1);
    assert.ok(layout.logo.bottom < layout.search.y);
    assert.ok(layout.search.bottom < layout.shortcuts.y);
    assert.ok(layout.logo.y >= 150 && layout.logo.y <= 260, `logo y=${layout.logo.y}`);
    assert.ok(layout.customize.right <= layout.viewport.width);
    assert.ok(layout.customize.bottom <= layout.viewport.height);
    assert.ok(!layout.bodyText.includes('时钟'));
    assert.ok(!layout.bodyText.includes('天气'));
    assert.deepEqual(httpRequests, [], '默认纯色主页不应发出外部请求');
  });

  await step('新建标签页时由扩展的 newtab.html 接管', async () => {
    const [newTab] = await Promise.all([
      context.waitForEvent('page'),
      page.evaluate(() => {
        chrome.tabs.create({});
      }),
    ]);
    await newTab.waitForURL(newtabUrl, { timeout: 10000 });
    await newTab.waitForLoadState('domcontentloaded');
    assert.equal(newTab.url(), newtabUrl);
    await newTab.locator('.page').waitFor({ state: 'visible' });
    assert.equal(await newTab.locator('.bing-logo').count(), 1);
    await newTab.close();
    await page.bringToFront();
  });

  await page.screenshot({ path: path.join(artifactsDir, '01-home-default.png') });

  console.log('\n搜索');
  await step('输入中文、空格、Emoji 后 Enter 用 Bing 搜索', async () => {
    const input = page.locator('.search__input');
    const query = '新标签页 测试 😀';
    await input.fill(query);
    await Promise.all([
      page.waitForURL(/https:\/\/www\.bing\.com\/search\?/),
      input.press('Enter'),
    ]);
    assert.equal(new URL(page.url()).searchParams.get('q'), query);
    assert.equal(await page.title(), 'Bing 搜索结果');
    await page.goBack();
    await page.locator('.page').waitFor({ state: 'visible' });
  });

  await step('以 http(s):// 开头的地址直接打开，其余当关键词搜索', async () => {
    const input = page.locator('.search__input');
    await input.fill('https://example.com/e2e?x=1');
    await Promise.all([page.waitForURL(/https:\/\/example\.com\/e2e\?x=1/), input.press('Enter')]);
    assert.equal(page.url(), 'https://example.com/e2e?x=1');
    await page.goBack();
    await page.locator('.page').waitFor({ state: 'visible' });
  });

  console.log('\n快捷方式');
  await step('添加、校验、编辑、移除快捷方式', async () => {
    await addShortcutViaDialog('GitHub', 'github.com');
    const github = page.getByRole('link', { name: 'GitHub', exact: true });
    await github.waitFor({ state: 'visible' });
    assert.equal(await github.getAttribute('href'), 'https://github.com/');
    await waitForStorage((data) => data.shortcuts?.length === 2, '添加 GitHub');

    // 非法 URL：显示错误且不关闭弹窗、不保存。
    await page.locator('.shortcut--add').click();
    const addDialog = page.getByRole('dialog', { name: '添加快捷方式' });
    await addDialog.locator('#shortcut-url-input').fill('javascript:alert(1)');
    await addDialog.getByRole('button', { name: '添加', exact: true }).click();
    assert.equal(await addDialog.locator('.field__error').textContent(), '只支持 http:// 或 https:// 网址');
    assert.equal(await page.locator('.shortcut-item').count(), 3); // Bing + GitHub + 添加快捷方式
    await page.keyboard.press('Escape');
    await addDialog.waitFor({ state: 'detached' });

    // 悬停出现 “更多” 按钮 → 修改快捷方式。
    const githubItem = page.locator('.shortcut-item').filter({ hasText: 'GitHub' });
    await githubItem.locator('.shortcut').hover();
    await githubItem.getByRole('button', { name: 'GitHub 的选项' }).click();
    const menu = page.getByRole('menu', { name: 'GitHub 选项' });
    await menu.waitFor({ state: 'visible' });
    await menu.getByRole('menuitem', { name: '修改快捷方式' }).click();
    const editDialog = page.getByRole('dialog', { name: '修改快捷方式' });
    await editDialog.waitFor({ state: 'visible' });
    assert.equal(await editDialog.locator('#shortcut-title-input').inputValue(), 'GitHub');
    await editDialog.locator('#shortcut-title-input').fill('GitHub 代码');
    await editDialog.getByRole('button', { name: '保存', exact: true }).click();
    await editDialog.waitFor({ state: 'detached' });
    await page.getByRole('link', { name: 'GitHub 代码', exact: true }).waitFor({ state: 'visible' });
    await waitForStorage(
      (data) => data.shortcuts?.some((item) => item.title === 'GitHub 代码'),
      '修改 GitHub 标题',
    );

    // 再添加一个知乎，让主页截图更有代表性。
    await addShortcutViaDialog('知乎', 'zhihu.com');
    await page.getByRole('link', { name: '知乎', exact: true }).waitFor({ state: 'visible' });
    await waitForStorage((data) => data.shortcuts?.length === 3, '添加知乎');
  });

  await step('点击添加无名称的快捷方式时用域名补全名称', async () => {
    await page.locator('.shortcut--add').click();
    const dialog = page.getByRole('dialog', { name: '添加快捷方式' });
    await dialog.locator('#shortcut-url-input').fill('www.example.org/docs');
    await dialog.getByRole('button', { name: '添加', exact: true }).click();
    await dialog.waitFor({ state: 'detached' });
    const link = page.getByRole('link', { name: 'example.org', exact: true });
    await link.waitFor({ state: 'visible' });
    assert.equal(await link.getAttribute('href'), 'https://www.example.org/docs');
    // 通过 “更多 → 移除” 删除它，回到 3 个快捷方式。
    const item = page.locator('.shortcut-item').filter({ hasText: 'example.org' });
    await item.locator('.shortcut').hover();
    await item.getByRole('button', { name: 'example.org 的选项' }).click();
    await page.getByRole('menu').getByRole('menuitem', { name: '移除' }).click();
    await page.getByRole('menuitem', { name: '移除' }).waitFor({ state: 'detached' });
    await waitForStorage((data) => data.shortcuts?.length === 3, '移除 example.org');
  });

  await page.screenshot({ path: path.join(artifactsDir, '02-home-light-with-shortcuts.png') });

  console.log('\n自定义面板：主题、背景和快捷方式排序');
  await step('面板默认打开背景页并能用键盘 Escape 关闭且还原焦点', async () => {
    const panel = await openPanel();
    assert.equal(await panel.getByRole('tab', { name: '背景', exact: true }).getAttribute('aria-selected'), 'true');
    assert.equal(await panel.getByRole('button', { name: '关闭自定义面板' }).evaluate((el) => el === document.activeElement), true);
    await page.screenshot({ path: path.join(artifactsDir, '09-panel-background.png') });
    await closePanel();
    assert.equal(
      await page.locator('.customize-button').evaluate((el) => el === document.activeElement),
      true,
    );
  });

  await step('切换深色主题即时生效并持久化', async () => {
    const panel = await openPanel();
    await selectPanelTab(panel, '主题');
    await panel.getByRole('button', { name: '深色', exact: true }).click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector('.page')).backgroundColor === 'rgb(32, 33, 36)',
    );
    await page.screenshot({ path: path.join(artifactsDir, '10-panel-theme.png') });
    await waitForStorage((data) => data.settings?.appearance?.theme === 'dark', '主题写入存储');
    await closePanel();
  });

  await page.screenshot({ path: path.join(artifactsDir, '03-home-dark.png') });

  await step('选择内置渐变：白字配色、再次切换仍正常', async () => {
    const panel = await openPanel();
    await panel.getByRole('button', { name: '潮汐', exact: true }).click();
    await page.locator('.background-layer--gradient').waitFor({ state: 'attached' });
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector('.bing-logo__word')).color === 'rgb(255, 255, 255)',
    );
    assert.equal(
      await page.locator('.shortcut-menu').count(),
      0,
    );
    await waitForStorage(
      (data) => data.settings?.appearance?.background?.kind === 'gradient' &&
        data.settings.appearance.background.gradientId === 'ocean',
      '渐变背景写入存储',
    );
    await closePanel();
  });

  await page.screenshot({ path: path.join(artifactsDir, '04-home-gradient.png') });

  await step('刷新页面后主题、渐变和快捷方式仍然保留', async () => {
    await page.reload();
    await page.locator('.page').waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.locator('.background-layer--gradient').waitFor({ state: 'attached' });
    assert.equal(await page.getByRole('link', { name: 'GitHub 代码', exact: true }).count(), 1);
    assert.equal(await page.getByRole('link', { name: '知乎', exact: true }).count(), 1);
  });

  console.log('\n自定义面板：快捷方式排序与 Bing 每日一图');
  await step('在面板里用上移按钮调整快捷方式顺序', async () => {
    const panel = await openPanel();
    await selectPanelTab(panel, '快捷方式');
    const titles = await panel.locator('.shortcut-row__title').allInnerTexts();
    assert.deepEqual(titles, ['Bing', 'GitHub 代码', '知乎']);
    await panel.getByRole('button', { name: '上移 知乎' }).click();
    const newTitles = await panel.locator('.shortcut-row__title').allInnerTexts();
    assert.deepEqual(newTitles, ['Bing', '知乎', 'GitHub 代码']);
    await waitForStorage(
      (data) => data.shortcuts?.map((item) => item.title).join(',') === 'Bing,知乎,GitHub 代码',
      '快捷方式排序写入存储',
    );
    await closePanel();
  });

  await step('在面板里拖动快捷方式调整顺序', async () => {
    const panel = await openPanel();
    await selectPanelTab(panel, '快捷方式');
    const rows = panel.locator('.shortcut-row');
    assert.equal(await rows.count(), 3);
    await rows.nth(2).dragTo(rows.nth(0));
    await waitForStorage(
      (data) => data.shortcuts?.map((item) => item.title).join(',') === 'GitHub 代码,Bing,知乎',
      '拖动排序写入存储',
    );
    const titles = await panel.locator('.shortcut-row__title').allInnerTexts();
    assert.deepEqual(titles, ['GitHub 代码', 'Bing', '知乎']);
    await closePanel();
  });

  await step('选择 Bing 每日一图，成功后显示图片和署名', async () => {
    const panel = await openPanel();
    await panel.getByRole('button', { name: 'Bing 每日一图', exact: true }).click();
    // 优先走真实网络；若运行环境访问不了 Bing，至少应看到备用渐变而不报错。
    await page.waitForTimeout(600);
    await page
      .locator('.background-layer__image')
      .waitFor({ state: 'attached', timeout: 30000 })
      .catch(() => null);
    const hasImage = await page.locator('.background-layer__image').count();
    if (hasImage > 0) {
      assert.match(await page.locator('.background-layer__image').getAttribute('src'), /^blob:/);
      await page.locator('.attribution').waitFor({ state: 'visible', timeout: 5000 });
      const statusText = await panel.locator('.bing-details__status').innerText();
      assert.match(statusText, /加载|已缓存/);
      await waitForStorage(
        (data) => data.settings?.appearance?.background?.kind === 'bing-daily',
        'Bing 壁纸设置写入存储',
      );
    } else {
      console.log('    （当前环境无法访问 Bing 图片接口，已验证降级到备用渐变）');
      assert.equal(await page.locator('.attribution').count(), 0);
      assert.ok((await panel.innerText()).includes('备用背景'));
    }
    await closePanel();
  });

  if ((await page.locator('.background-layer__image').count()) > 0) {
    await page.screenshot({ path: path.join(artifactsDir, '05-home-bing-daily.png') });
  }

  console.log('\n自定义面板：上传、滑杆、导入导出与重置');
  await step('上传本地图片设为背景并压缩为 WebP', async () => {
    const panel = await openPanel();
    const imageInput = panel.locator('input[type="file"][accept="image/jpeg,image/png,image/webp"]');
    await imageInput.setInputFiles(path.join(fixtureDir, 'sample-wallpaper.jpg'));
    await panel.locator('.custom-bg').waitFor({ state: 'visible', timeout: 15000 });
    await waitForStorage(
      (data) => data.settings?.appearance?.background?.kind === 'custom',
      '自定义图片设置写入存储',
    );
    await page.waitForFunction(() => {
      const img = document.querySelector('.background-layer__image');
      return img && img.getAttribute('src')?.startsWith('blob:');
    });
    const record = await page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('bingnewpage-wallpapers', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const value = await new Promise((resolve, reject) => {
        const request = db.transaction('custom-wallpapers').objectStore('custom-wallpapers').get('current');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      db.close();
      return value ? { mimeType: value.mimeType, width: value.width, height: value.height, size: value.blob.size } : null;
    });
    assert.ok(record, 'IndexedDB 应保存当前自定义图片');
    assert.equal(record.mimeType, 'image/webp');
    assert.equal(record.width, 1600);
    assert.equal(record.height, 1000);
    assert.ok(record.size < 20 * 1024 * 1024);
  });

  await step('非法图片给出错误提示且旧背景不受影响', async () => {
    const panel = panelLocator();
    const imageInput = panel.locator('input[type="file"][accept="image/jpeg,image/png,image/webp"]');
    await imageInput.setInputFiles(path.join(fixtureDir, 'not-an-image.png'));
    const error = panel.locator('.inline-error');
    await error.waitFor({ state: 'visible', timeout: 10000 });
    assert.match(await error.innerText(), /无法读取/);
    assert.equal((await getStorage()).settings.appearance.background.kind, 'custom');
    assert.equal(await page.locator('.background-layer__image').count(), 1);
  });

  await step('遮罩滑杆即时生效并保存', async () => {
    const panel = panelLocator();
    const slider = panel.locator('#overlay-slider');
    const before = Number(await slider.inputValue());
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    const after = Number(await slider.inputValue());
    assert.ok(after > before);
    assert.equal(after, before + 5);
    await waitForStorage(
      (data) => data.settings?.appearance?.background?.overlay === after,
      '遮罩强度写入存储',
    );
    const opacity = await page.locator('.background-layer__scrim').evaluate((el) => el.style.opacity);
    assert.ok(Math.abs(Number(opacity) - after / 70) < 0.001);
  });

  await step('关闭面板后自定义背景正常显示', async () => {
    await closePanel();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(artifactsDir, '06-home-custom-image.png') });
  });

  await step('导出配置为有效 JSON，自定义图片不包含在配置中', async () => {
    const panel = await openPanel();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      panel.getByRole('button', { name: '导出配置', exact: true }).click(),
    ]);
    assert.match(download.suggestedFilename(), /^bingnewpage-config-\d{4}-\d{2}-\d{2}\.json$/);
    const exportPath = path.join(artifactsDir, 'exported-config.json');
    await download.saveAs(exportPath);
    const exported = JSON.parse(await readFile(exportPath, 'utf8'));
    assert.equal(exported.app, 'BingNewPage');
    assert.equal(exported.schemaVersion, 1);
    assert.equal(exported.settings.appearance.background.kind, 'custom');
    assert.equal(exported.settings.appearance.theme, 'dark');
    assert.equal(exported.shortcuts.length, 3);
    assert.ok(!('blob' in exported));
    await page.locator('.toast', { hasText: '配置已导出' }).waitFor({ state: 'visible' });
  });

  await step('导入修改后的配置即时生效（浅色 + 薄荷渐变 + 新标签页打开搜索）', async () => {
    const panel = panelLocator();
    const exportPath = path.join(artifactsDir, 'exported-config.json');
    const config = JSON.parse(await readFile(exportPath, 'utf8'));
    config.settings.appearance.theme = 'light';
    config.settings.appearance.background = { kind: 'gradient', gradientId: 'meadow' };
    config.settings.search.openInNewTab = true;
    const importPath = path.join(artifactsDir, 'import-meadow.json');
    await writeFile(importPath, JSON.stringify(config, null, 2), 'utf8');
    const importInput = panel.locator('input[type="file"][accept=".json,application/json"]');
    await importInput.setInputFiles(importPath);
    await page.locator('.toast', { hasText: '配置已导入' }).waitFor({ state: 'visible', timeout: 5000 });
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    await page.waitForFunction(
      () =>
        document.querySelector('.background-layer--gradient') !== null &&
        document.querySelector('.background-layer--gradient').style.backgroundImage.includes('gradient'),
    );
    const stored = await getStorage();
    assert.equal(stored.settings.search.openInNewTab, true);
    assert.equal(stored.settings.appearance.background.gradientId, 'meadow');
    await closePanel();
  });

  await step('导入非法 JSON 显示错误且不改变当前配置', async () => {
    const panel = await openPanel();
    const before = await getStorage();
    const badPath = path.join(artifactsDir, 'invalid-config.json');
    await writeFile(badPath, '{ this is not json', 'utf8');
    await panel.locator('input[type="file"][accept=".json,application/json"]').setInputFiles(badPath);
    await page.locator('.toast', { hasText: '导入失败：文件不是有效的 JSON' }).waitFor({
      state: 'visible',
      timeout: 5000,
    });
    const after = await getStorage();
    assert.equal(after.settings.appearance.background.gradientId, before.settings.appearance.background.gradientId);
    assert.equal(after.settings.search.openInNewTab, true);
    await closePanel();
  });

  await step('搜索结果改为新标签页打开时 window.open 生效', async () => {
    const input = page.locator('.search__input');
    await input.fill('测试新标签页打开');
    const [newPage] = await Promise.all([
      context.waitForEvent('page'),
      input.press('Enter'),
    ]);
    await newPage.waitForLoadState('domcontentloaded');
    const opened = new URL(newPage.url());
    assert.equal(opened.hostname, 'www.bing.com');
    assert.equal(opened.searchParams.get('q'), '测试新标签页打开');
    await newPage.close();
  });

  await step('保存的自定义图片不会因为导入其它背景而丢失', async () => {
    const exists = await page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('bingnewpage-wallpapers', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const value = await new Promise((resolve, reject) => {
        const request = db.transaction('custom-wallpapers').objectStore('custom-wallpapers').get('current');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      db.close();
      return Boolean(value?.blob);
    });
    assert.equal(exists, true);
  });

  await step('移除自定义图片需要确认，确认后回到默认背景', async () => {
    const panel = await openPanel();
    await panel.getByRole('button', { name: '我的图片', exact: true }).waitFor({ state: 'visible' });
    await panel.getByRole('button', { name: '我的图片', exact: true }).click();
    await waitForStorage(
      (data) => data.settings?.appearance?.background?.kind === 'custom',
      '重新选中自定义图片',
    );
    await panel.getByRole('button', { name: '移除图片', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: '移除自定义图片？' });
    await confirm.waitFor({ state: 'visible' });
    await confirm.getByRole('button', { name: '移除', exact: true }).click();
    await confirm.waitFor({ state: 'detached' });
    await waitForStorage(
      (data) => data.settings?.appearance?.background?.kind === 'default',
      '移除图片后回到默认背景',
    );
    assert.equal(await panel.getByRole('button', { name: '我的图片', exact: true }).count(), 0);
    assert.equal(await page.locator('.background-layer').count(), 0);
  });

  await step('恢复默认：确认后主题、背景和快捷方式全部回到初始状态', async () => {
    const panel = panelLocator();
    await panel.getByRole('button', { name: '恢复默认', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: '恢复默认设置？' });
    await confirm.waitFor({ state: 'visible' });
    await confirm.getByRole('button', { name: '取消', exact: true }).click();
    await confirm.waitFor({ state: 'detached' });
    // 取消不会改变任何设置。
    assert.equal((await getStorage()).shortcuts.length, 3);
    await panel.getByRole('button', { name: '恢复默认', exact: true }).click();
    const confirmAgain = page.getByRole('dialog', { name: '恢复默认设置？' });
    await confirmAgain.getByRole('button', { name: '恢复默认', exact: true }).click();
    await confirmAgain.waitFor({ state: 'detached' });
    await page.locator('.toast', { hasText: '已恢复默认设置' }).waitFor({ state: 'visible' });
    await waitForStorage(
      (data) =>
        data.shortcuts?.length === 1 &&
        data.shortcuts[0]?.title === 'Bing' &&
        data.settings?.appearance?.theme === 'system' &&
        data.settings?.appearance?.background?.kind === 'default' &&
        data.settings?.search?.openInNewTab === false,
      '恢复默认写入存储',
    );
    await closePanel();
    await page.waitForFunction(() => document.querySelectorAll('.shortcut').length === 2);
    assert.equal(await page.locator('.background-layer').count(), 0);
  });

  console.log('\n窄屏与错误检查');
  await step('360px 窄屏无横向溢出，搜索框与面板适配', async () => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForTimeout(150);
    const metrics = await page.evaluate(() => {
      const search = document.querySelector('.search').getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        searchLeft: search.left,
        searchRight: search.right,
        searchWidth: search.width,
        customize: (() => {
          const r = document.querySelector('.customize-button').getBoundingClientRect();
          return { left: r.left, right: r.right, bottom: r.bottom };
        })(),
      };
    });
    assert.ok(metrics.scrollWidth <= metrics.innerWidth, JSON.stringify(metrics));
    assert.ok(metrics.searchLeft >= 0 && metrics.searchRight <= metrics.innerWidth);
    assert.ok(metrics.customize.left >= 0 && metrics.customize.right <= metrics.innerWidth);
    const panel = await openPanel();
    const box = await panel.boundingBox();
    assert.ok(box && Math.abs(box.width - 360) < 1, JSON.stringify(box));
    await page.screenshot({ path: path.join(artifactsDir, '07-narrow-panel.png') });
    await closePanel();
    await page.screenshot({ path: path.join(artifactsDir, '08-narrow-home.png') });
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await step('达到 10 个快捷方式后隐藏添加入口并禁用面板添加按钮', async () => {
    await page.evaluate(async () => {
      const ten = Array.from({ length: 10 }, (_, index) => ({
        id: `limit-${index}`,
        title: `站点 ${index + 1}`,
        url: `https://example${index + 1}.com/`,
      }));
      await chrome.storage.local.set({ shortcuts: ten });
    });
    await page.waitForFunction(() => document.querySelectorAll('.shortcut-item').length === 10);
    assert.equal(await page.locator('.shortcut--add').count(), 0);
    const panel = await openPanel();
    await selectPanelTab(panel, '快捷方式');
    assert.equal(
      await panel.getByRole('button', { name: '添加快捷方式', exact: true }).isDisabled(),
      true,
    );
    assert.ok((await panel.innerText()).includes('10 / 10'));
    assert.ok((await panel.innerText()).includes('已达到 10 个上限'));
    await closePanel();
  });

  await step('全流程没有未捕获的页面错误', async () => {
    assert.deepEqual(runtimeErrors, []);
  });

  console.log(`\n全部通过：${passed} 项检查。截图位于 ${path.relative(root, artifactsDir)}`);
} catch (error) {
  console.error('\nE2E 失败：', error);
  if (runtimeErrors.length > 0) {
    console.error('浏览器内错误：\n' + runtimeErrors.join('\n'));
  }
  process.exitCode = 1;
} finally {
  await context.close();
  await rm(userDataDir, { recursive: true, force: true });
}
