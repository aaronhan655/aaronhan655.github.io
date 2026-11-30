# 怎么更新作品集网站

所有修改都可以直接在 GitHub 网页上完成，不需要安装任何软件。每次保存（Commit）后，大约 1–2 分钟网站就会自动更新。

## 加一个新项目（最常用）

1. **上传图片**：进入仓库的 `assets/img/` 文件夹 → 点 **Add file → Upload files**。
   在上传页面顶部的路径框里，在 `img/` 后面输入新文件夹名加斜杠，例如 `my-new-game/`，再把图片拖进去 → **Commit changes**。
   图片建议导出为 JPG，宽度 1600–2400 像素，单张不超过 1 MB 左右。
2. **复制模板**：打开 `_projects/_template.md` → 点右上角 **…** → 复制全部内容。
3. **新建项目文件**：回到 `_projects/` 文件夹 → **Add file → Create new file**，文件名填 `my-new-game.md`（小写英文、数字和横线），把模板粘贴进去。
4. **填内容**：
   - 删掉 `published: false` 这一行；
   - 按注释改标题、封面路径、角色、工具等；
   - `gallery` 下面每两行是一张图（`image` 和 `caption`），要几张就复制几组；
   - `---` 下面用 Markdown 写正文：`## 标题` 是一个小节，`- ` 开头是列表，`**文字**` 是加粗。
5. 点 **Commit changes**，等 1–2 分钟刷新网站就能看到。首页卡片和"Next"链接都会自动生成。

## 修改已有项目

打开 `_projects/` 里对应的 `.md` 文件 → 点铅笔图标 → 修改 → **Commit changes**。

- **调整顺序**：改每个项目的 `order` 数字，数字越小越靠前。
- **加视频**：把 YouTube 或 Vimeo 链接粘贴到 `video: ""` 的引号里，会自动嵌入播放器。也可以把 mp4 文件（建议小于 50 MB）传到 `assets/video/`，再写 `video: "/assets/video/文件名.mp4"`，可选 `poster:` 填一张封面图路径。
- **暂时隐藏一个项目**：在它的开头加一行 `published: false`。

## 改个人信息、链接、奖项、工具

- `_config.yml`：名字、邮箱、求职状态，以及 LinkedIn / itch.io / Vimeo 链接（留空 `""` 就不显示）。
- `_data/awards.yml`：奖项列表。
- `_data/toolkit.yml`：工具列表。
- **更换简历 PDF**：进入 `assets/cv/` → **Add file → Upload files**，上传新的 PDF 并**命名为 `Aaron-Han-CV.pdf`**（覆盖旧文件）→ Commit。简历页的查看、下载和打印会自动用新文件。手机上显示的预览图是 `assets/cv/cv-preview.jpg`，也可以用同名图片替换。

## 出错了怎么办

- 如果保存后网站没有更新，打开仓库的 **Actions** 标签页，看最新一条是不是红色 ✗，点进去能看到是哪个文件、哪一行出了问题。
- 最常见的错误：引号没成对、冒号后面少了空格、`gallery` 下面的缩进不对（`- image:` 前面要有两个空格，`caption:` 前面要有四个空格）。
- 想撤销一次修改：在仓库首页点 **commits**，找到那次修改，可以查看并复原之前的内容。
