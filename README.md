# BingNewPage

一个极简的新标签页 Edge 扩展：主页只有**背景图片**、左下角图片署名和右下角的**自定义新标签页**按钮。没有搜索框、快捷方式、时钟、天气或资讯流。

## 功能（v0.1.0）

- **极简主页**：只显示当前背景和右下角设置按钮；Bing / Unsplash 图片会在左下角显示一行来源署名。
- **背景可选**：默认纯色、Bing 每日一图、Unsplash 精选图、上传本地图片。图片按原样显示，不提供遮罩或模糊调节。
- **Bing 每日一图**：联网获取 4K（3840×2160）图片并缓存到 IndexedDB（最近 3 张），UHD 不可用时自动退回 1920×1080；失败时显示缓存或备用纯色背景。
- **Unsplash 精选图**：从精选图片直链随机取一张 4K 图片（宽度 3840px）并缓存；每天自动换一张，也可点「换一张」立即更换；不需要 API Key 或账号。
- **本地图片**：JPG / PNG / WebP，上传前在本地压缩，只存在本机 IndexedDB。
- **跟随系统主题**：浅色 / 深色随 Windows 设置切换，影响默认背景和设置面板配色。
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

点击右下角「自定义新标签页」打开右侧面板，里面只有背景设置：

- **默认**：跟随系统主题的纯色背景，不发出任何网络请求。
- **Bing 每日一图**：每天通过 Bing 的公开图片接口获取，成功后缓存到 IndexedDB。断网或接口失败时显示上一张缓存或备用纯色背景。
- **Unsplash 精选图**：从一组精选的 `images.unsplash.com` 图片直链里随机取一张并缓存；同一天内显示缓存，跨天时自动重新随机一张，点「换一张」也会避开当前图片立即更换。不需要 API Key 或账号。
- **上传图片**：点击或拖入图片，支持 JPG / PNG / WebP，单个文件最大 20MB；在浏览器本地解码、缩到最长边 3840px 并转成 WebP 后只存入本机 IndexedDB。GIF 不支持。面板里可「更换图片」或「移除图片」（移除需确认）。

主题固定跟随系统，设置面板通过 `Esc` 关闭，关闭后焦点回到设置按钮。

## 权限与隐私

| 权限 | 用途 |
| --- | --- |
| `storage` | 在本机保存背景设置 |
| `https://www.bing.com/*`、`https://cn.bing.com/*` | 仅用于获取 Bing 每日一图的元数据和图片 |
| `https://images.unsplash.com/*`、`https://unsplash.com/*` | 仅用于下载 Unsplash 精选图片、展示图片归属链接 |
| `chrome_url_overrides.newtab` | 用 `newtab.html` 接管新标签页（不是权限提示项） |

- 不申请 `tabs`、`history`、`bookmarks`、`cookies` 或 `<all_urls>`；不读取浏览历史。
- 没有任何统计 SDK、错误上报、广告或账号。
- 默认纯色主页不发出任何外部网络请求；只有选中对应图片背景时才会下载图片。
- 不加载远程脚本、网络字体或 CDN 资源。
- Bing 每日图片接口不是带 SLA 的正式商业 API；如果公开上架，请自行确认图片使用条款和发布范围。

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
  components/            # BackgroundLayer、CustomizePanel、Modal 等
  hooks/                 # 系统主题、壁纸资源加载与回收
  services/              # chrome.storage、IndexedDB 缓存、Bing 接口、图片压缩
  shared/                # 类型、默认值、校验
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

- Vitest：壁纸响应解析、Unsplash 精选图、存储回退、设置规范化等单元测试通过。
- `pnpm e2e`：在真实 Edge 159 中加载 `dist/` 的检查通过，覆盖新标签页接管、跟随系统主题、设置面板、Bing 每日一图、Unsplash 精选图、自定义图片上传与压缩、360px 窄屏和错误提示。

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
- 主题固定跟随系统，不能在面板里切换。
- 不提供账号或云同步；设置只在当前浏览器配置目录本地保存。
- 自定义图片只保存在本机，不随浏览器配置同步；更换设备或浏览器配置后需要重新上传。
- 仅面向 Edge 桌面版；不兼容 Firefox 或移动端。
- Bing 每日一图依赖外部接口和网络；接口或版权政策变化可能导致图片不可用（此时仍有备用纯色背景和自定义图片可用）。
- Unsplash 精选图是固定的一组直链，图片可能下线；获取失败时仍可用缓存、备用纯色背景和自定义图片。
