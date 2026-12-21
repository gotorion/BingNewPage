# BingNewPage

一个 Chrome 风格的新标签页 Edge 扩展：保留 Google 新标签页的简洁布局，把中间的 Google 换成 **Bing**。

![BingNewPage 默认主页（带快捷方式）](docs/screenshots/home-shortcuts.png)

默认是跟随系统主题的纯净背景，没有时钟、天气或资讯流。主页只有四样东西：Bing 字标、圆角搜索框、快捷方式、右下角的「自定义新标签页」。

## 首版功能（v0.1.0）

- **Chrome 式主页**：Bing 字标、居中搜索框、快捷方式一排、右下角铅笔按钮。
- **Bing 搜索**：默认且固定使用 Bing；输入以 `http://` 或 `https://` 开头的地址直接打开，其余内容当关键词搜索。
- **快捷方式**：最多 10 个。主页的 `＋ 添加快捷方式` 或「自定义 → 快捷方式」里添加；悬停图标后的 `⋮` 可修改／移除；支持拖动排序和上移/下移按钮。可切换为显示浏览器「最近使用的」常访站点。favicon 优先用浏览器本地接口，取不到时显示首字母方块。
- **自定义背景**：默认纯色、Bing 每日一图、Unsplash 精选图、上传本地图片。图片按原样显示，不提供遮罩/模糊调节；Bing 与 Unsplash 图片都有本地缓存，获取失败会退回备用背景。Unsplash 用精选图片直链随机取图，无需 API Key，可点「换一张」切换。
- **浅色 / 深色 / 跟随系统**：面板里切换即时生效。
- **键盘与无障碍**：搜索框自动聚焦；`Ctrl+K` 或 `/` 回到搜索框，`Esc` 清空或关闭面板；弹窗陷阱焦点并在关闭后还原；支持 `prefers-reduced-motion`。
- **本地优先**：设置存 `chrome.storage.local`，自定义图片和 Bing 壁纸缓存存 IndexedDB；没有账号、统计或远程脚本。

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
> 项目不是微软或 Google 的官方产品；Bing 是 Microsoft 的商标。

## 使用说明

### 搜索

- 打开新标签页后直接输入即可，搜索框自动聚焦。
- `Enter` 提交；`Esc` 清空；`Ctrl+K` 或 `/` 可在页面任意非输入位置回到搜索框。
- 中文输入法组合输入时按 `Enter` 只选词，不会误触发搜索。
- 搜索结果始终在当前标签页打开。

### 快捷方式

- 点击主页末尾的 `＋ 添加快捷方式` 添加。名称留空时自动使用域名；网址不写协议时补全 `https://`。
- 悬停快捷方式后点右上角 `⋮`：修改快捷方式 / 移除。
- 打开「自定义 → 快捷方式」可显示或隐藏整个快捷方式区、编辑列表、拖动或用箭头排序。
- 「主页显示」可切换来源：**我添加的**（默认，用自己的列表）或**最近使用的**（显示浏览器最常访问的站点，自动更新；主页上不可编辑/删除）。两种来源互不干扰，切回即恢复自己的列表。
- 只接受 `http://` 和 `https://` 网址；达到 10 个后 `＋` 隐藏，面板里的添加按钮会禁用并说明原因。

### 自定义

点击右下角「自定义新标签页」打开右侧面板，共三个标签页：

| 标签页 | 内容 |
| --- | --- |
| 背景 | 默认、Bing 每日一图、Unsplash 精选图、上传图片 |
| 快捷方式 | 显示开关、来源切换（我添加的 / 最近使用的）、快捷方式列表、拖动/按钮排序、添加/修改/移除 |
| 主题 | 浅色 / 深色 / 跟随系统 |

- **Bing 每日一图**会联网请求 Bing 的每日图片接口（`www.bing.com/HPImageArchive.aspx`），成功后把图片缓存到 IndexedDB，最多保留最近 3 张。断网或接口失败时显示上一张缓存或备用纯色背景，不阻塞搜索和快捷方式。
- **Unsplash 精选图**从一组精选的 `images.unsplash.com` 图片直链里随机取一张，下载后缓存到 IndexedDB；下次打开直接显示缓存，点「换一张」会避开当前图片重新随机。不需要 API Key 或账号，断网时显示上一张缓存或备用纯色背景。
- **上传图片**支持 JPG / PNG / WebP，单个文件最大 20MB；在浏览器本地解码、缩到最长边 3840px 并转成 WebP 后只存入本机 IndexedDB。GIF 不支持。

## 截图

| 默认（纯色跟随系统） | 深色主题 |
| --- | --- |
| ![默认浅色主页](docs/screenshots/home-default.png) | ![深色主题主页](docs/screenshots/home-dark.png) |
| **Bing 每日一图** | **自定义上传图片** |
| ![Bing 每日一图](docs/screenshots/home-bing-daily.png) | ![自定义图片](docs/screenshots/home-custom.png) |

更多：`docs/screenshots/` 里还有 360px 窄屏主页和窄屏面板的截图。更完整的功能与技术说明见 [docs/DESIGN.md](docs/DESIGN.md)。

## 权限与隐私

| 权限 | 用途 |
| --- | --- |
| `storage` | 在本机保存设置和快捷方式 |
| `favicon` | 通过浏览器本地 `_favicon` 接口显示站点图标 |
| `topSites` | 仅在切换到「最近使用的」时读取浏览器最常访问的站点 |
| `https://www.bing.com/*`、`https://cn.bing.com/*` | 仅用于获取 Bing 每日一图的元数据和图片 |
| `https://images.unsplash.com/*`、`https://unsplash.com/*` | 仅用于下载 Unsplash 精选图片、展示图片归属链接 |
| `chrome_url_overrides.newtab` | 用 `newtab.html` 接管新标签页（不是权限提示项） |

- 不申请 `tabs`、`history`、`bookmarks`、`cookies` 或 `<all_urls>`；「最近使用的」只读常访站点列表，不读取浏览历史。
- 没有任何统计 SDK、错误上报、广告或账号。
- 默认纯色主页不发出任何外部网络请求；普通搜索只在按 `Enter` 后跳转到 Bing。
- 不发送搜索建议，不请求第三方图标服务；不加载远程脚本、网络字体或 CDN 资源。
- Bing 每日图片接口不是带 SLA 的正式商业 API；如果公开上架，请自行确认图片使用条款和发布范围。

## 技术结构

- Manifest V3，目标浏览器 Edge 桌面版 Chromium 120+（开发时在 Edge 159 验证）。
- React 19 + TypeScript + Vite 8，无 UI 组件库、无网络字体。
- 图标全部内联 SVG；Bing 字标的图形路径来自 TheSVG（经 Iconify API 获取），旁边的文字用系统 Segoe UI 字体。
- 应用图标由 `scripts/generate-icons.py` 用 Pillow 本地生成。

```
public/
  manifest.json          # MV3 清单
  background.js          # 点击工具栏图标时打开 newtab.html
  icons/                 # 生成的 PNG 图标
src/
  App.tsx                # 页面骨架和状态编排
  components/            # SearchBox、ShortcutGrid、CustomizePanel、Modal 等
  features/search/       # 输入判定与 Bing 搜索 URL
  hooks/                 # 系统主题、壁纸资源加载与回收、常访站点
  services/              # chrome.storage、IndexedDB 缓存、Bing 接口、图片压缩、favicon、常访站点
  shared/                # 类型、默认值、校验
  styles/                # 设计令牌和全部样式
tests/                   # Vitest 单元/组件测试与图片样本
scripts/e2e.mjs          # 真实 Edge 无头端到端检查
scripts/generate-icons.py
docs/                    # 设计稿与截图
```

### 可用命令

```powershell
pnpm dev      # Vite 浏览器预览（用 localStorage 代替扩展存储，完整功能请加载 dist）
pnpm build    # tsc --noEmit && vite build，产物在 dist/
pnpm test     # Vitest 单元/组件测试
pnpm e2e      # 真实 Edge 扩展端到端检查（需要先 pnpm build，Windows 默认 Edge 路径可用 EDGE_PATH 覆盖）
```

### 第一版验证

- Vitest：40 个单元/组件测试通过（搜索 URL、URL 校验、常访站点转换、壁纸响应解析、存储回退、搜索框交互、快捷方式弹窗校验等）。
- `pnpm e2e`：在真实 Edge 159 中加载 `dist/` 的检查通过，覆盖新标签页接管、搜索跳转、快捷方式增删改/排序与来源切换、主题切换、Bing 每日一图、Unsplash 精选图、自定义图片上传与压缩、360px 窄屏和错误提示。
- 构建产物：JS 约 86KB（gzip）、CSS 约 6.5KB（gzip），低于设计稿 150KB 的预算。

## 上架到 Edge 加载项商店

> 上架已暂缓，以后再做。完整待办见 [TODO.md](TODO.md)。

完整步骤和可直接粘贴的商店文案见 [docs/STORE_SUBMISSION.md](docs/STORE_SUBMISSION.md)。仓库里已经准备好提交所需素材：

- `release/BingNewPage-0.1.0.zip`：可直接上传的扩展包（`manifest.json` 位于压缩包根目录）
- `store/logo-300.png`：300×300 商店徽标
- `store/screenshots/`：5 张 1280×800 商店截图
- `docs/privacy.html`：可部署到 GitHub Pages 的隐私政策页面

提交入口是 [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview)；开发者注册免费。上传 zip 并填写商店信息、权限理由、隐私政策和认证说明后提交审核。若要让隐私政策通过 GitHub Pages 公开访问，在仓库 `Settings → Pages` 中选择 `master` 分支的 `/docs` 目录，地址为 `https://gotorion.github.io/BingNewPage/privacy.html`。

## 当前限制

- 只支持中文界面，没有英文。
- 固定使用 Bing，不提供搜索建议、语音输入、以图搜图。
- 不提供时钟、天气、资讯流或壁纸图库。
- 不提供账号或云同步；设置只在当前浏览器配置目录本地保存。
- 自定义图片只保存在本机，不随浏览器配置同步；更换设备或浏览器配置后需要重新上传。
- 仅面向 Edge 桌面版；不兼容 Firefox 或移动端。
- Bing 每日一图依赖外部接口和网络；接口或版权政策变化可能导致图片不可用（此时仍有备用纯色背景和自定义图片可用）。
- Unsplash 精选图是固定的一组直链，图片可能下线；获取失败时仍可用缓存、备用纯色背景和自定义图片。
