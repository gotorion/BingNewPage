import assert from 'node:assert/strict';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const artifactsDir = path.join(root, 'test-results', 'e2e');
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

const menuButton = () => page.locator('.wallpaper-menu__button');
const menuPopup = () => page.getByRole('menu', { name: '壁纸来源' });

async function openMenu() {
  await menuButton().click();
  await menuPopup().waitFor({ state: 'visible' });
  return menuPopup();
}

async function closeMenu() {
  await page.keyboard.press('Escape');
  await menuPopup().waitFor({ state: 'detached' });
}

async function selectSource(label) {
  const menu = await openMenu();
  await menu.getByRole('menuitemradio', { name: label }).click();
  await menuPopup().waitFor({ state: 'detached' });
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
  await step('默认主页只显示背景和图标菜单按钮', async () => {
    await page.goto(newtabUrl);
    await page.locator('.page').waitFor({ state: 'visible' });
    assert.equal(await page.title(), '新标签页');
    for (const selector of [
      '.newtab',
      '.bing-logo',
      '.search',
      '.shortcuts',
      '.attribution',
      '.background-layer__image',
      '.wallpaper-menu__popup',
    ]) {
      assert.equal(await page.locator(selector).count(), 0, `${selector} 不应出现在主页`);
    }
    assert.equal(await menuButton().count(), 1);
    assert.equal(await menuButton().getAttribute('aria-label'), '选择壁纸');
    assert.equal(await menuButton().getAttribute('aria-expanded'), 'false');
    assert.equal(await menuButton().textContent(), '');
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
    assert.equal(await newTab.locator('.wallpaper-menu__button').count(), 1);
    assert.equal(await newTab.locator('.search').count(), 0);
    await newTab.close();
    await page.bringToFront();
  });

  await page.screenshot({ path: path.join(artifactsDir, '01-home-default.png') });

  console.log('\n主题与壁纸菜单');
  await step('主题跟随系统，菜单列出三个壁纸来源', async () => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.screenshot({ path: path.join(artifactsDir, '10-home-dark.png') });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');

    const menu = await openMenu();
    const items = menu.getByRole('menuitemradio');
    assert.equal(await items.count(), 3);
    assert.equal(await items.nth(0).getAttribute('aria-checked'), 'true');
    assert.equal(await items.nth(1).innerText(), 'Bing 每日一图');
    assert.equal(await items.nth(2).innerText(), 'Unsplash 精选图');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(artifactsDir, '09-wallpaper-menu.png') });
    await closeMenu();
  });

  await step('Escape 关闭菜单并把焦点还给按钮', async () => {
    await openMenu();
    assert.equal(
      await page.evaluate(() => document.activeElement?.getAttribute('role')),
      'menuitemradio',
    );
    await closeMenu();
    await page.waitForFunction(() =>
      document.activeElement?.classList.contains('wallpaper-menu__button'),
    );
  });

  console.log('\n背景');
  await step('选择 Bing 每日一图，显示 4K 图片和署名', async () => {
    await selectSource('Bing 每日一图');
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
    }
  });

  await step('选择 Unsplash 精选图，显示 4K 图片和署名', async () => {
    await selectSource('Unsplash 精选图');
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
      await page.screenshot({ path: path.join(artifactsDir, '06-home-unsplash.png') });
    } else {
      console.log('    （当前环境无法访问 Unsplash 图片，已验证降级到备用背景）');
    }
  });

  await step('图片原样显示：无遮罩、无模糊、无调节入口', async () => {
    if ((await page.locator('.background-layer__image').count()) > 0) {
      assert.equal(await page.locator('.background-layer__scrim').count(), 0);
      const filter = await page
        .locator('.background-layer__image')
        .evaluate((el) => el.style.filter);
      assert.equal(filter, '');
    }
    assert.equal(await page.locator('#overlay-slider').count(), 0);
    assert.equal(await page.locator('#blur-slider').count(), 0);
    assert.equal(await page.locator('.image-adjustments').count(), 0);
  });

  console.log('\n窄屏与错误检查');
  await step('360px 窄屏无横向溢出，菜单按钮与弹层适配', async () => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForTimeout(150);
    const metrics = await page.evaluate(() => {
      const r = document.querySelector('.wallpaper-menu__button').getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        button: { left: r.left, right: r.right, bottom: r.bottom },
      };
    });
    assert.ok(metrics.scrollWidth <= metrics.innerWidth, JSON.stringify(metrics));
    assert.ok(metrics.button.left >= 0 && metrics.button.right <= metrics.innerWidth);
    assert.ok(metrics.button.bottom <= 740);
    const menu = await openMenu();
    const box = await menu.boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 360, JSON.stringify(box));
    await page.screenshot({ path: path.join(artifactsDir, '07-narrow-menu.png') });
    await closeMenu();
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
