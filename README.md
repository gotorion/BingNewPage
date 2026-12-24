# BingNewPage

一个极简的新标签页 Edge 扩展：主页只有**背景图片**、左下角图片署名和右下角的**壁纸菜单按钮**。没有搜索框、快捷方式、时钟、天气或资讯流。

## 功能（v0.1.0）

- **极简主页**：只显示当前背景和右下角图标按钮；左下角显示一行来源署名。
- **背景可选**：五类 Unsplash 精选图分类（自然风光、海洋沙滩、城市建筑、星空夜色、文艺复兴）。图片按原样显示，不提供遮罩或模糊调节。
- **Unsplash 精选图**：从所选分类的 `images.unsplash.com` 图片直链里随机取一张 4K 图片（宽度 3840px）并缓存；同一小时内复用缓存，跨小时自动换一张。不需要 API Key 或账号。
- **跟随系统主题**：浅色 / 深色随 Windows 设置切换，影响菜单配色。
- **本地优先**：设置存 `chrome.storage.local`，图片缓存存 IndexedDB；没有账号、统计或远程脚本。

## 安装到 Edge

需要 Node.js 22+（开发时使用 Node 24）和 pnpm。

```powershell
pnpm install
pnpm build
```

然后：

1. 在 Edge 地址栏打开 `edge://extensions`。
2. 打开左侧或页面的「开发人员模式」。
3. 点击「加载解压缩的扩展」，选择项目里的 `dist` 文件夹。
4. 新建标签页（`Ctrl+T`）即可看到 BingNewPage。

也可以运行 `pnpm e2e` 用无头 Edge 自动验证：它会临时启动浏览器并加载 `dist/`，不会修改你日常使用的浏览器配置。

> 如果另一个扩展也在接管新标签页，先停用它——Edge 同一时间只允许一个扩展覆盖新标签页。企业策略可能限制加载扩展。
>
> 项目不是微软的官方产品；Bing 是 Microsoft 的商标。

## 使用说明

### 自定义背景

点击右下角图标按钮打开壁纸菜单，里面是四个 Unsplash 图片分类：

- **自然风光**：山川、森林、湖泊等自然景观（默认选中）。
- **海洋沙滩**：海浪、沙滩、瀑布。
- **城市建筑**：天际线、建筑立面、夜景街景。
- **星空夜色**：星空、银河、夜晚山野。
- **文艺复兴**：佛罗伦萨、威尼斯、罗马等文艺复兴风格的城市与建筑。

选择分类后从对应分类的精选图片直链里随机取一张并缓存；同一小时内显示缓存，跨小时自动重新随机一张。断网或获取失败时显示上一张缓存或备用纯色背景。不需要 API Key 或账号。

菜单里当前分类带勾选标记。用 `Esc` 关闭菜单，关闭后焦点回到图标按钮；也可以直接用方向键在选项间移动。主题固定跟随系统，不能切换。

## 权限与隐私

| 权限 | 用途 |
| --- | --- |
| `storage` | 在本机保存背景设置 |
| `https://images.unsplash.com/*`、`https://unsplash.com/*` | 仅用于下载 Unsplash 精选图片、展示图片归属链接 |
| `chrome_url_overrides.newtab` | 用 `newtab.html` 接管新标签页（不是权限提示项） |

- 不申请 `tabs`、`history`、`bookmarks`、`cookies` 或 `<all_urls>`；不读取浏览历史。
- 没有任何统计 SDK、错误上报、广告或账号。
- 不加载远程脚本、网络字体或 CDN 资源。
- Unsplash 图片直链不是带 SLA 的正式商业 API；如果公开上架，请自行确认图片使用条款和发布范围。

## 技术结构

- Manifest V3，目标浏览器 Edge 桌面版 Chromium 120+（开发时在 Edge 159 验证）。
- React 19 + TypeScript + Vite 8，无 UI 组件库、无网络字体。
- 图标全部内联 SVG；应用图标由 `scripts/generate-icons.py` 用 Pillow 本地生成。

```
public/
  manifest.json          # MV3 清单
  background.js          # 点击工具栏图标时打开 newtab.html
  icons/                 # 生成的 PNG 图标
src/
  App.tsx                # 页面骨架和状态编排
  components/            # BackgroundLayer、WallpaperMenu 等
  hooks/                 # 系统主题、壁纸资源加载与回收
  services/              # chrome.storage、IndexedDB 缓存、Unsplash 图片下载
  shared/                # 类型、默认值、校验、分类常量
  styles/                # 设计令牌和全部样式
tests/                   # Vitest 单元测试与图片样本
scripts/e2e.mjs          # 真实 Edge 无头端到端检查
scripts/generate-icons.py
docs/                    # 设计稿与截图
```

### 可用命令

```powershell
pnpm dev      # Vite 浏览器预览（用 localStorage 代替扩展存储，完整功能请加载 dist）
pnpm build    # tsc --noEmit && vite build，产物在 dist/
pnpm test     # Vitest 单元测试
pnpm e2e      # 真实 Edge 扩展端到端检查（需要先 pnpm build，Windows 默认 Edge 路径可用 EDGE_PATH 覆盖）
```

### 验证

- Vitest：Unsplash 分类图片选取、缓存新鲜度、存储回退、设置规范化等单元测试通过。
- `pnpm e2e`：在真实 Edge 159 中加载 `dist/` 的检查通过，覆盖新标签页接管、跟随系统主题、壁纸菜单、分类切换、4K 图片显示、360px 窄屏和错误提示。

## 上架到 Edge 加载项商店

> 上架已暂缓，以后再做。完整待办见 [TODO.md](TODO.md)。

完整步骤和可直接粘贴的商店文案见 [docs/STORE_SUBMISSION.md](docs/STORE_SUBMISSION.md)。仓库里已经准备好提交所需素材：

- `release/BingNewPage-0.1.0.zip`：可直接上传的扩展包（`manifest.json` 位于压缩包根目录）
- `store/logo-300.png`：300×300 商店徽标
- `store/screenshots/`：5 张 1280×800 商店截图
- `docs/privacy.html`：可部署到 GitHub Pages 的隐私政策页面

提交入口是 [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview)；开发者注册免费。上传 zip 并填写商店信息、权限理由、隐私政策和认证说明后提交审核。

## 当前限制

- 只支持中文界面，没有英文。
- 主页不提供搜索、快捷方式、时钟、天气或资讯流。
- 主题固定跟随系统，不能切换。
- 不提供账号或云同步；设置只在当前浏览器配置目录本地保存。
- 仅面向 Edge 桌面版；不兼容 Firefox 或移动端。
- Unsplash 精选图是固定的一组直链，图片可能下线；获取失败时仍可用缓存或备用纯色背景。