import assert from 'node:assert/strict';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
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
  return page.evaluate(() => chrome.storage.local.get(['settings']));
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

async function waitForImageLoaded() {
  await page.waitForFunction(
    () => {
      const img = document.querySelector('.background-layer__image');
      return img && img.complete && img.naturalWidth > 0;
    },
    null,
    { timeout: 15000 },
  );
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

  page = await context.newPage();
  attachErrorListeners(page);
  const httpRequests = [];
  page.on('request', (request) => {
    if (/^https?:/i.test(request.url())) {
      httpRequests.push(request.url());
    }
  });

  console.log('\n初始页面');
  await step('默认主页只显示背景和设置按钮', async () => {
    await page.goto(newtabUrl);
    await page.locator('.page').waitFor({ state: 'visible' });
    assert.equal(await page.title(), '新标签页');
    for (const selector of [
      '.newtab',
      '.bing-logo',
      '.search',
      '.shortcuts',
      '.shortcut-item',
      '.attribution',
      '.background-layer__image',
    ]) {
      assert.equal(await page.locator(selector).count(), 0, `${selector} 不应出现在主页`);
    }
    assert.equal(await page.locator('.customize-button').count(), 1);
    assert.equal(await page.locator('.customize-button').textContent(), '自定义新标签页');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
    await page.waitForTimeout(400);
    assert.deepEqual(httpRequests, [], '默认纯色主页不应发出外部请求');
  });

  await step('新建标签页由扩展的 newtab.html 接管', async () => {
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
    assert.equal(await newTab.locator('.customize-button').count(), 1);
    assert.equal(await newTab.locator('.search').count(), 0);
    await newTab.close();
    await page.bringToFront();
  });

  await page.screenshot({ path: path.join(artifactsDir, '01-home-default.png') });

  console.log('\n主题与设置面板');
  await step('主题跟随系统，面板只有背景选项', async () => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');

    const panel = await openPanel();
    assert.equal(await panel.getByRole('tab').count(), 0);
    assert.equal(await panel.locator('.customize-tabs').count(), 0);
    assert.equal(await panel.getByRole('button', { name: 'Bing 每日一图', exact: true }).count(), 1);
    assert.equal(await panel.getByRole('button', { name: 'Unsplash', exact: true }).count(), 1);
    await page.screenshot({ path: path.join(artifactsDir, '09-panel-background.png') });
    await closePanel();
  });

  await step('面板可用 Escape 关闭并把焦点还给设置按钮', async () => {
    const panel = await openPanel();
    assert.ok(panel);
    assert.equal(
      await page.evaluate(() => document.activeElement?.getAttribute('aria-label')),
      '关闭自定义面板',
    );
    await closePanel();
    await page.waitForFunction(
      () => document.activeElement?.classList.contains('customize-button'),
    );
  });

  console.log('\n背景');
  await step('选择 Bing 每日一图，显示图片和署名', async () => {
    const panel = await openPanel();
    await panel.getByRole('button', { name: 'Bing 每日一图', exact: true }).click();
    await page.waitForTimeout(600);
    await page
      .locator('.background-layer__image')
      .waitFor({ state: 'attached', timeout: 30000 })
      .catch(() => null);
    if ((await page.locator('.background-layer__image').count()) > 0) {
      await waitForImageLoaded();
      const size = await page
        .locator('.background-layer__image')
        .evaluate((img) => ({ width: img.naturalWidth, height: img.naturalHeight }));
      assert.ok(size.width >= 3840, `Bing 图片应为 4K，实际 ${size.width}x${size.height}`);
      assert.match(await page.locator('.background-layer__image').getAttribute('src'), /^blob:/);
      await page.locator('.attribution').waitFor({ state: 'visible', timeout: 5000 });
      assert.match(await page.locator('.attribution').innerText(), /Bing/);
      await waitForStorage(
        (data) => data.settings?.appearance?.background?.kind === 'bing-daily',
        'Bing 壁纸设置写入存储',
      );
      await page.screenshot({ path: path.join(artifactsDir, '05-home-bing-daily.png') });
    } else {
      console.log('    （当前环境无法访问 Bing 图片接口，已验证降级到备用背景）');
      assert.equal(await page.locator('.attribution').count(), 0);
      assert.ok((await panel.innerText()).includes('备用背景'));
    }
    await closePanel();
  });

  await step('选择 Unsplash 精选图，可换一张且署名正确', async () => {
    const panel = await openPanel();
    await panel.getByRole('button', { name: 'Unsplash', exact: true }).click();
    await page.waitForTimeout(600);
    await page
      .locator('.background-layer__image')
      .waitFor({ state: 'attached', timeout: 30000 })
      .catch(() => null);
    if ((await page.locator('.background-layer__image').count()) > 0) {
      await waitForImageLoaded();
      const size = await page
        .locator('.background-layer__image')
        .evaluate((img) => ({ width: img.naturalWidth, height: img.naturalHeight }));
      assert.ok(size.width >= 3840, `Unsplash 图片应为 4K，实际 ${size.width}x${size.height}`);
      assert.match(await page.locator('.background-layer__image').getAttribute('src'), /^blob:/);
      await page.locator('.attribution').waitFor({ state: 'visible', timeout: 5000 });
      assert.match(await page.locator('.attribution').innerText(), /Unsplash/);
      await waitForStorage(
        (data) => data.settings?.appearance?.background?.kind === 'unsplash',
        'Unsplash 设置写入存储',
      );
      const firstSrc = await page.locator('.background-layer__image').getAttribute('src');
      await panel.getByRole('button', { name: '换一张' }).click();
      await page.waitForFunction(
        (previous) =>
          document.querySelector('.background-layer__image')?.getAttribute('src') !== previous,
        firstSrc,
        { timeout: 30000 },
      );
      await waitForImageLoaded();
      await page.screenshot({ path: path.join(artifactsDir, '06-home-unsplash.png') });
    } else {
      console.log('    （当前环境无法访问 Unsplash 图片，已验证降级到备用背景）');
      assert.ok((await panel.innerText()).includes('备用背景'));
    }
    await closePanel();
  });

  await step('图片原样显示：无遮罩、无模糊、无调节入口', async () => {
    if ((await page.locator('.background-layer__image').count()) > 0) {
      assert.equal(await page.locator('.background-layer__scrim').count(), 0);
      const filter = await page
        .locator('.background-layer__image')
        .evaluate((el) => el.style.filter);
      assert.equal(filter, '');
    }
    const panel = await openPanel();
    assert.equal(await panel.locator('#overlay-slider').count(), 0);
    assert.equal(await panel.locator('#blur-slider').count(), 0);
    assert.equal(await panel.locator('.image-adjustments').count(), 0);
    await closePanel();
  });

  console.log('\n自定义图片');
  await step('上传本地图片设为背景并压缩为 WebP', async () => {
    const panel = await openPanel();
    const imageInput = panel.locator('input[type="file"][accept="image/jpeg,image/png,image/webp"]');
    await imageInput.setInputFiles(path.join(fixtureDir, 'sample-wallpaper.jpg'));
    await panel.locator('.custom-bg').waitFor({ state: 'visible', timeout: 15000 });
    await waitForStorage(
      (data) => data.settings?.appearance?.background?.kind === 'custom',
      '自定义图片设置写入存储',
    );
    await waitForImageLoaded();
    const record = await page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('bingnewpage-wallpapers');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const value = await new Promise((resolve, reject) => {
        const request = db
          .transaction('custom-wallpapers')
          .objectStore('custom-wallpapers')
          .get('current');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      db.close();
      return value
        ? {
            mimeType: value.mimeType,
            width: value.width,
            height: value.height,
            size: value.blob.size,
          }
        : null;
    });
    assert.ok(record, 'IndexedDB 应保存当前自定义图片');
    assert.equal(record.mimeType, 'image/webp');
    assert.equal(record.width, 1600);
    assert.equal(record.height, 1000);
    assert.ok(record.size < 20 * 1024 * 1024);
    await closePanel();
  });

  await step('非法图片给出错误提示且旧背景不受影响', async () => {
    const panel = await openPanel();
    const imageInput = panel.locator('input[type="file"][accept="image/jpeg,image/png,image/webp"]');
    await imageInput.setInputFiles(path.join(fixtureDir, 'not-an-image.png'));
    const error = panel.locator('.inline-error');
    await error.waitFor({ state: 'visible', timeout: 10000 });
    assert.match(await error.innerText(), /无法读取/);
    assert.equal((await getStorage()).settings.appearance.background.kind, 'custom');
    assert.equal(await page.locator('.background-layer__image').count(), 1);
    await closePanel();
    await page.screenshot({ path: path.join(artifactsDir, '06-home-custom-image.png') });
  });

  await step('移除自定义图片需要确认，确认后回到默认背景', async () => {
    const panel = await openPanel();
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
    // 触发按钮已从 DOM 移除，焦点不在面板内，改用关闭按钮退出。
    await panel.getByRole('button', { name: '关闭自定义面板' }).click();
    assert.equal(await page.locator('.background-layer').count(), 0);
  });

  console.log('\n窄屏与错误检查');
  await step('360px 窄屏无横向溢出，设置按钮与面板适配', async () => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForTimeout(150);
    const metrics = await page.evaluate(() => {
      const r = document.querySelector('.customize-button').getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        customize: { left: r.left, right: r.right, bottom: r.bottom },
      };
    });
    assert.ok(metrics.scrollWidth <= metrics.innerWidth, JSON.stringify(metrics));
    assert.ok(metrics.customize.left >= 0 && metrics.customize.right <= metrics.innerWidth);
    assert.ok(metrics.customize.bottom <= 740);
    const panel = await openPanel();
    const box = await panel.boundingBox();
    assert.ok(box && Math.abs(box.width - 360) < 1, JSON.stringify(box));
    await page.screenshot({ path: path.join(artifactsDir, '07-narrow-panel.png') });
    await closePanel();
    await page.screenshot({ path: path.join(artifactsDir, '08-narrow-home.png') });
    await page.setViewportSize({ width: 1440, height: 900 });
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
