# 发布到 Microsoft Edge 加载项商店

本文是 BingNewPage 的提交清单和可直接粘贴的文案。官方流程参考：

- [发布 Microsoft Edge 扩展](https://learn.microsoft.com/zh-cn/microsoft-edge/extensions/publish/publish-extension)
- [注册为 Microsoft Edge 扩展开发人员](https://learn.microsoft.com/zh-cn/microsoft-edge/extensions/publish/create-dev-account)
- [Microsoft Edge 加载项网站开发人员策略](https://learn.microsoft.com/zh-cn/legal/microsoft-edge/extensions/developer-policies)

## 1. 注册开发者账号（只需一次）

1. 打开 [Partner Center 的 Edge 开发者入口](https://partner.microsoft.com/dashboard/microsoftedge/overview)，用你的 Microsoft 账号登录。
2. 按页面提示加入 Microsoft Edge 计划。用个人 GitHub 账号登录也可以，Partner Center 会创建一个 Microsoft 账号。
3. 填写开发者信息并同意开发者协议。向 Edge 计划提交扩展**不收注册费**，具体资料以 Partner Center 页面为准。

## 2. 准备可直接上传的扩展包

上传包必须是 `.zip`，并且 `manifest.json` 要在压缩包**根目录**（不能把 `dist` 这一层打进去）。

```powershell
pnpm install
pnpm build
Compress-Archive -Path .\dist\* -DestinationPath .\BingNewPage-0.1.0.zip -Force
```

本仓库已经准备好一个可直接上传的包：

- `release/BingNewPage-0.1.0.zip`

该包由 `scripts/prepare-store-assets.py` 从 `dist/` 自动生成并校验过，压缩包内包含：

```
manifest.json
newtab.html
background.js
assets/newtab-*.css
assets/newtab-*.js
icons/icon16.png, icon32.png, icon48.png, icon128.png
```

以后每次更新版本时：

1. 修改 `public/manifest.json` 和 `package.json` 里的版本号（例如 `0.1.1`）。
2. 重新运行 `pnpm build`。
3. 重新生成 zip 后在 Partner Center 选择「更新」→ 上传新的包并提交认证。
4. 不要把 `node_modules/`、源码、测试或 `docs/` 打进上传包。

## 3. 商店素材

| 素材 | 要求 | 本仓库已准备好的文件 |
| --- | --- | --- |
| 扩展徽标 | 1:1，推荐 300×300，最小 128×128 | `store/logo-300.png` |
| 屏幕截图 | 640×480 或 1280×800，最多 6 张 | `store/screenshots/` 里的 5 张 1280×800 PNG |
| 小型促销磁贴 | 440×280，可选 | 未生成，可自行制作后上传 |
| 大型促销磁贴 | 1400×560，可选 | 未生成，可自行制作后上传 |

商店截图建议展示：默认纯色主页、Bing 每日一图、Unsplash 精选图、上传自定义背景、设置面板。

重新生成素材和上传包：

```powershell
pnpm build
python scripts/prepare-store-assets.py
```

> 运行该脚本需要 Python 和 Pillow。仓库中的 `docs/screenshots/` 原图是 1440×900，商店不接受这个尺寸；脚本已把它们缩放到 1280×800 并输出到 `store/screenshots/`。

## 4. 隐私政策 URL（必须可公开访问）

静态隐私政策已经放在 `docs/privacy.html`。在 GitHub 仓库里启用 GitHub Pages：

1. 打开 `https://github.com/gotorion/BingNewPage/settings/pages`
2. Source 选择 **Deploy from a branch**
3. Branch 选择 **master**，目录选择 **/docs**，点击 Save
4. 等 1–2 分钟后访问检查（无痕窗口也要能打开）：
   **https://gotorion.github.io/BingNewPage/privacy.html**

在 Partner Center 的隐私政策 URL 栏填写上面的 HTTPS 地址。若暂时没启用 Pages，也可以先填 GitHub 上可公开打开的页面地址：
`https://github.com/gotorion/BingNewPage/blob/master/docs/privacy.html`，但正式提交建议使用 GitHub Pages 地址。

## 5. 在 Partner Center 提交

1. 登录 [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview)。
2. 在 Edge 工作区点击「创建新扩展」。
3. 上传 `release/BingNewPage-0.1.0.zip`，等待页面校验通过。
4. **可用性 / Availability**：先选 `Public`，市场选「所有市场」（或至少选中国和你想发布的市场）。
5. **属性 / Properties**：
   - 类别：建议「效率 / Productivity」或「个性化 / Personalization」
   - 网站：可填 `https://github.com/gotorion/BingNewPage`
   - 支持联系人：可填 `https://github.com/gotorion/BingNewPage/issues`
   - 成人内容：否
6. **隐私 / Privacy**：按下文第 6 节填写。
7. **Microsoft Store 一览 / Store listing**：按下文第 7 节填写，语言选择中文（简体）。
8. **提交扩展 / Publish**：在「认证说明」中粘贴第 8 节的测试说明，点击发布并等待认证。

官方文档说明认证最多可能需要 7 个工作日。通过后扩展会自动上架，Partner Center 状态会变为「在 Microsoft Store 中」。

## 6. 可粘贴的隐私与权限说明

### 单一用途说明

```text
BingNewPage 的唯一用途是替换 Microsoft Edge 的默认新标签页，提供一个只显示背景图片和设置按钮的极简页面。用户可以选择 Bing 每日一图、Unsplash 精选图或上传自己的图片作为背景。所有设置和图片都保存在用户本机。
```

### 权限理由

`storage`：

```text
在本机保存用户的背景选择。不同步到开发者服务器。
```

`https://www.bing.com/*` 和 `https://cn.bing.com/*`：

```text
当用户选择“Bing 每日一图”作为可选背景时，用于请求 Bing 的公开每日图片接口并下载对应图片。选择默认纯色背景时不会发起此请求。
```

`https://images.unsplash.com/*` 和 `https://unsplash.com/*`：

```text
当用户选择“Unsplash 精选图”作为可选背景时，用于从精选的图片直链下载背景图片，并展示图片归属链接。该来源不需要账号或 API Key；选择默认纯色背景时不会发起此请求。
```

`newtab` 覆盖：

```text
chrome_url_overrides.newtab 让扩展页面替代默认新标签页。
```

### 远程代码

选择 **否，我没有使用远程代码**。扩展的脚本和样式全部随 zip 打包，没有加载远程脚本，也没有使用 `eval`。

### 数据使用

- 本扩展的开发者不收集个人数据，不接统计 SDK，不出售数据。
- Bing 每日一图会访问 Bing 的公开图片接口，Unsplash 精选图会访问 Unsplash 的图片直链。详情见隐私政策第 2 节。
- 不读取浏览历史、书签或常访站点；不请求第三方图标服务。
- 隐私政策 URL：`https://gotorion.github.io/BingNewPage/privacy.html`

## 7. 商店一览文案（简体中文）

**扩展名称**：由 manifest 自动填入 `BingNewPage`（只读）。

**简短说明**：由 manifest 的 `description` 自动填入（只读）。

**搜索词（可选）**：

```text
新标签页, 壁纸, Bing, Unsplash, 每日壁纸, 背景自定义, 极简, 效率
```

**详细说明（可粘贴，约 400 字，满足至少 250 字的要求）**：

```text
BingNewPage 是一个极简的新标签页扩展，把你的 Microsoft Edge 新标签页变成一张干干净净的壁纸页。

打开新标签页，你只会看到背景图片、左下角的图片来源署名，以及右下角的“自定义新标签页”按钮。没有搜索框、快捷方式、时钟、天气或资讯流。

主要功能：
• 默认纯色背景跟随系统浅色/深色主题，不发出任何网络请求。
• Bing 每日一图：联网获取每日图片并缓存在本机，失败时自动使用缓存或备用背景。
• Unsplash 精选图：从精选图片直链随机取一张并缓存，可点“换一张”切换，不需要账号或 API Key。
• 上传自己的图片：支持 JPG/PNG/WebP，最大 20MB，上传前在浏览器本地压缩，只保存在本机。
• 图片按原样显示，不提供遮罩或模糊调节。

所有设置和图片都保存在本机；没有账号系统，没有统计，也没有广告。BingNewPage 是独立项目，不是微软官方扩展。
```

**扩展徽标**：上传 `store/logo-300.png`。

**屏幕截图**：依次上传 `store/screenshots/` 中的 5 张图片。

## 8. 认证测试说明

```text
测试不需要任何账号、登录或特殊权限。

1. 在 Edge 的扩展管理中加载或安装扩展后，按 Ctrl+T 新建标签页，应显示 BingNewPage 页面：只有背景、左下角署名（图片背景时）和右下角的“自定义新标签页”按钮，没有搜索框或快捷方式。
2. 右下角按钮可打开设置面板，里面只有背景设置：默认、Bing 每日一图、Unsplash 精选图、上传本地图片。按 Esc 可关闭面板并把焦点还给设置按钮。
3. “Bing 每日一图”会访问 https://www.bing.com 的公开每日图片接口，“Unsplash 精选图”会访问 https://images.unsplash.com 下载精选图片，均需要网络；获取失败时自动使用备用纯色背景。选择默认纯色背景时不会发起任何外部网络请求。
4. 上传图片仅在浏览器本地处理（支持 JPG/PNG/WebP，最大 20MB），保存在 IndexedDB；损坏文件会给出错误提示且不影响原背景。
5. 主题固定跟随系统浅色/深色设置；设置面板和弹窗配色会随之变化。
6. 360px 窄屏下设置按钮和面板仍可用，页面无横向溢出。
```

## 9. 提交后

- 在 Partner Center 的扩展页面查看认证状态；若被退回，按认证报告修复后重新上传 zip 并提交。
- 认证通过后，扩展会出现在 Microsoft Edge 加载项网站；仪表盘状态会变为「在 Microsoft Store 中」。
- 记录下 Partner Center 为扩展分配的加载项 ID / 商店 URL，之后更新时使用同一个产品。
- 发布更新时递增 `public/manifest.json` 的 `version`，上传新的 zip，并在认证说明中写明更新内容。
