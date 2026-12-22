# BingNewPage 设计说明

## 1. 目标

把 Edge 的新标签页变成一个极简的「壁纸页」：主页只有背景图片、图片来源署名和右下角的壁纸菜单按钮。不提供搜索、快捷方式、时钟、天气或资讯流。

## 2. 页面结构

```
┌──────────────────────────────────────────────┐
│                                              │
│                 背景（铺满视口）               │
│                                              │
│                                              │
│  图片来自 Bing 每日一图                       │
│                                        [ 图标 ] │
└──────────────────────────────────────────────┘
```

点击右下角图标按钮弹出菜单：

```
                            ┌──────────────────┐
                            │ ✓ 默认背景        │
                            │   Bing 每日一图   │
                            │   Unsplash 精选图 │
                            └──────────────────┘
                                        [ 图标 ]
```

- 背景层绝对定位铺满 `.page`，图片用 `object-fit: cover` 居中裁切，按原样显示（不加遮罩、不加模糊）。
- 左下角署名仅在 Bing / Unsplash 图片加载成功时出现，可点击打开来源页面；默认纯色背景不显示署名。
- 右下角图标按钮是主页上唯一的交互入口，固定定位；按钮本身不显示文字，用 `aria-label="选择壁纸"` 提供可访问名称。
- 主题固定跟随系统：决定默认纯色背景和菜单配色；图片背景时主页文字使用浅色配色。
- 最小按 360px 宽设计；`prefers-reduced-motion` 下动画立即完成。

## 3. 背景选项

| 背景 | 外观 | 网络 | 说明 |
| --- | --- | --- | --- |
| 默认（初始值） | 跟随主题的纯色页面 | 无 | 不发出任何图片请求 |
| Bing 每日一图 | 全屏 cover 图片，原样显示 | 需要，取不到时用备用纯色背景 | 通过 Bing 公开图片接口获取 4K（3840×2160）UHD 图片并缓存最近 3 张；UHD 不可用时退回 1920×1080 |
| Unsplash 精选图 | 全屏 cover 图片，原样显示 | 需要，取不到时用备用纯色背景 | 从精选 `images.unsplash.com` 直链随机取 4K 图片（宽度 3840px）并缓存；每天自动换一张，无需 API Key |

图片类背景不提供遮罩、模糊等调节滑杆，也不提供手动换图/重试操作。

## 4. 壁纸菜单

- 图标按钮用 `aria-haspopup="menu"` 和 `aria-expanded` 表达状态；菜单用 `role="menu"`，三个选项用 `role="menuitemradio"`。
- 当前来源带勾选标记和强调色，不只靠颜色区分。
- 点击选项立即切换背景并关闭菜单，焦点回到图标按钮。
- `Esc` 关闭菜单并把焦点还给按钮；方向键 / `Home` / `End` 在选项间移动；点击菜单外部也能关闭。
- 设置变化即时生效，去抖约 150ms 写入存储；保存失败用 Toast 提示。
- 不再有弹窗、抽屉或设置面板。

## 5. 数据模型

```ts
type BackgroundKind = 'default' | 'bing-daily' | 'unsplash';
type BackgroundSetting = { kind: BackgroundKind };

type Settings = {
  schemaVersion: 1;
  appearance: { background: BackgroundSetting };
};
```

旧版本存储里的主题、快捷方式、遮罩、模糊和自定义图片字段在读取时会被丢弃。

## 6. 存储与缓存

- 设置：`chrome.storage.local` 的 `settings` 键；普通网页预览时用 `localStorage` 后备。
- 图片：IndexedDB 数据库 `bingnewpage-wallpapers`（v2）。
  - `bing-wallpapers`：按日期存储，最多保留 3 张，按 `date` 索引。
  - `unsplash-wallpapers`：只保留当前一张，键 `current`。
- 所有图片以 Blob 形式存本地，展示时用 `URL.createObjectURL`，背景切换或组件卸载时释放。

## 7. 权限

Manifest V3：

```json
"permissions": ["storage"],
"host_permissions": [
  "https://www.bing.com/*",
  "https://cn.bing.com/*",
  "https://images.unsplash.com/*",
  "https://unsplash.com/*"
]
```

- `storage`：保存背景设置。
- Bing 主机权限：仅用于获取 Bing 每日一图的元数据和图片。
- Unsplash 主机权限：仅用于下载精选图片和展示归属链接。
- 不申请 `tabs`、`history`、`bookmarks`、`cookies`、`topSites` 或 `favicon` 权限；不读取浏览历史或常访站点。
- 脚本全部随扩展打包，不加载远程脚本，不使用 `eval`，沿用 MV3 默认 CSP。

## 8. 状态流与降级

1. 页面脚本先按系统外观设置底层颜色，减少首屏闪烁。
2. 配置从 `chrome.storage.local` 到达后应用背景类型。
3. Bing：先显示已缓存图片；今日未缓存时后台请求，成功后替换。
4. Unsplash：先显示上次缓存；缓存属于今天则直接复用，跨天时后台下载一张新的随机精选图。
5. 任一图片来源失败时：显示上一张缓存，或退回备用纯色背景；不显示错误阻塞页面。
6. 设置变化 → 更新内存状态 → 立即反映到界面 → 去抖写入存储 → 其他新标签页通过 `onChanged` 同步。

## 9. 无障碍与性能

- 菜单按钮和选项都可用键盘操作，焦点有可见轮廓；选中状态同时用勾选和强调色表示。
- 状态变化用 `aria-live` 提示；图片本身 `aria-hidden`。
- 只动画 opacity / transform；`prefers-reduced-motion` 下缩短所有动画。
- 默认纯色背景可交互目标 < 100ms，不等待任何网络或图片。
- 不加载 Google 字体、图标 CDN、分析脚本；图标全部内联 SVG。

## 10. 不做

搜索、快捷方式、常访站点、主题切换、设置弹窗、手动换图、搜索建议、语音输入、以图搜图、时钟、天气、资讯流、壁纸图库、账号、云同步、远程脚本和网络字体。

## 11. 验证

- `pnpm test`：壁纸响应解析、Unsplash 精选图、存储回退、设置规范化等单元测试。
- `pnpm e2e`：真实 Edge 中验证新标签页接管、跟随系统主题、壁纸菜单、Bing 与 Unsplash 图片、360px 窄屏和无运行时错误。
