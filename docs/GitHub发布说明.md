# GitHub 发布

此目录是本地《石斛小铺》1.9.0 的独立发布副本，包含音效和角色眨眼。

仓库： https://github.com/pxyyyypan-code/shihu-shop

游戏： https://pxyyyypan-code.github.io/shihu-shop/

仓库的 Pages 设置使用 `Deploy from a branch`，分支 `gh-pages`，目录 `/ (root)`。`main` 保存源码，`gh-pages` 仅保存运行文件。

更新时运行 `npm run publish:pages`。脚本先运行测试，再从当前文件创建全新的发布目录，以普通快进推送更新 `gh-pages`，由 GitHub Pages 自动上线。只有测试通过才会上传网站；不会强制覆盖远端历史。

发布脚本要求 GitHub CLI 已登录，且 `origin` 指向上述仓库。若使用独立的 CLI 配置目录，请先设置 `GH_CONFIG_DIR` 为该目录。脚本通过现有 CLI 登录进行认证，不保存令牌。

网站仅包含运行所需的 HTML、CSS、src 和 assets；本地备份、日志、临时文件不上传。测试、工具和开发说明保留在仓库，未发布为游戏网页。

本地原目录后续修改不会自动同步：将确认后的运行文件同步到此发布副本，提交并推送 main，然后运行发布命令。不要复制 work、凭据文件或用户存档。

存档保存在玩家当前浏览器的当前网站中。本地网址与 GitHub Pages 网址的存档独立，不会自动迁移或跨设备同步。

素材保留原始质量。首次访问需要下载场景图片，速度取决于用户网络；后续访问可使用浏览器缓存。游戏不依赖本机服务运行。
