# TODO

> 状态：**暂缓上架，以后再提交到 Microsoft Edge 加载项商店。**
> 首版（0.1.0）的开发和构建已完成，目前只在本地加载或侧载使用，尚未提交到商店。
>
> 记录日期：2026-12-16

## 上架前准备（以后做）

- [ ] **确定发布范围**：个人自用、公开上架，还是先以 `Hidden` 可见性发布
- [ ] 注册 [Microsoft Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview) 的 Edge 扩展开发者账号（免费）
- [ ] 开启 GitHub Pages：仓库 `Settings → Pages` → `master` 分支 → `/docs` 目录
- [ ] 确认隐私政策可公开访问：<https://gotorion.github.io/BingNewPage/privacy.html>
- [ ] 上架前重新跑一遍验证：`pnpm test`、`pnpm e2e`
- [ ] 确认 `public/manifest.json` 的版本号、名称、描述是本次要发布的版本
- [ ] 运行 `pnpm build` 和 `pnpm store:prepare`，重新生成素材和上传包
- [ ] 核对 `store/logo-300.png`、`store/screenshots/` 的 6 张 1280×800 截图和商店文案
- [ ] （可选）制作促销磁贴：小型 440×280、大型 1400×560
- [ ] （可选）决定是否需要英文商店一览；当前扩展界面仅有中文

## 提交到 Partner Center（以后做）

- [ ] 在 Partner Center 点击「创建新扩展」
- [ ] 上传 `release/BingNewPage-<版本号>.zip`（由 `pnpm store:prepare` 生成）
- [ ] 可用性：选择 Public / Hidden 和市场范围
- [ ] 属性：填写类别（建议「搜索工具」或「效率」）、网站和支持联系方式
- [ ] 隐私：填写单一用途说明、权限理由和数据处理说明
- [ ] 隐私：填入可公开访问的隐私政策 URL
- [ ] 隐私：远程代码选择「否」
- [ ] 商店一览：粘贴中文详细说明，上传徽标和 6 张截图
- [ ] 填写认证测试说明
- [ ] 点击发布，等待认证（官方说明最长约 7 个工作日）
- [ ] 通过后记录加载项 ID、商店 URL，并更新 README 里的安装/链接信息

## 以后发版时

- [ ] 修改 `public/manifest.json` 和 `package.json` 的版本号
- [ ] `pnpm test && pnpm build && pnpm e2e`
- [ ] `pnpm store:prepare` 重新生成上传包和商店素材
- [ ] 在 Partner Center 更新扩展包并提交认证，同时写明更新内容

## 已准备好的材料

- [x] 提交清单和可粘贴文案：[docs/STORE_SUBMISSION.md](docs/STORE_SUBMISSION.md)
- [x] 隐私政策页面：[docs/privacy.html](docs/privacy.html)
- [x] 商店徽标：`store/logo-300.png`（300×300）
- [x] 6 张 1280×800 商店截图：`store/screenshots/`
- [x] 首次上传包：`release/BingNewPage-0.1.0.zip`（本地构建产物，已被 `.gitignore` 忽略，可随时重新生成）
- [x] 自动生成素材/上传包的脚本：[scripts/prepare-store-assets.py](scripts/prepare-store-assets.py)

## 备注

- `release/`、`dist/`、`test-results/` 和 `node_modules/` 不提交到 Git；换电脑后先 `pnpm install && pnpm build`，再运行 `python scripts/prepare-store-assets.py` 即可重新生成可上传的 zip。
- 隐私政策里的联系方式和仓库地址已按当前 GitHub 仓库 `gotorion/BingNewPage` 填写；如果仓库改名，记得同步修改 `docs/privacy.html`。
- BingNewPage 是独立项目，不是微软官方扩展。商店文案中保留这句话。
