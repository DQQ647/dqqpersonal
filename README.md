# 个人作品集网站

一个简洁、现代、响应式的个人网站模板，使用 **Astro + Markdown + 原生 CSS** 构建。无需数据库、后台或登录系统，构建后输出纯静态文件，适合部署到 Vercel 或 Cloudflare Pages。

## 功能

- 首页：个人简介、技术栈、精选项目和最新文章
- 关于我、项目展示、博客、联系方式、404 页面
- Markdown 内容集合：项目和文章均通过 frontmatter 管理
- 项目详情：介绍、技术栈、截图、GitHub 与在线体验链接
- 响应式布局，支持电脑与手机
- 浅色 / 深色模式，并记住用户选择
- SEO 基础标签、站点地图与静态输出
- 仅使用原生 CSS，未引入 UI 框架或复杂动画

## 目录

```text
.
├── public/
│   └── images/                 # 项目截图（当前为可替换的 SVG 示例）
├── src/
│   ├── components/             # 导航、页脚、项目卡片、文章卡片
│   ├── content/
│   │   ├── blog/               # Markdown 博客文章
│   │   └── projects/           # Markdown 项目案例
│   ├── layouts/                # 通用、文章和项目布局
│   ├── pages/                  # 路由页面
│   ├── styles/global.css       # 全站样式与主题变量
│   └── content.config.ts       # 内容集合的字段校验
├── astro.config.mjs
└── package.json
```

## 本地运行

要求：Node.js 20.19 或更高版本（推荐当前 LTS）。

```bash
npm install
npm run dev
```

打开终端显示的本地地址（通常为 `http://localhost:4321`）。生产构建与预览：

```bash
npm run build
npm run preview
```

构建结果位于 `dist/`，可直接作为静态网站托管。

## 编辑内容

### 修改个人资料

- 在 `src/components/Header.astro` 修改站点名。
- 在 `src/components/Footer.astro` 修改页脚名称。
- 在 `src/pages/index.astro`、`src/pages/about.astro` 修改个人简介和技术栈。
- 在 `src/pages/contact.astro` 将邮箱、GitHub、LinkedIn 替换为真实地址。
- 在 `astro.config.mjs` 将 `site` 改为正式域名。这样 sitemap 与 canonical 链接会正确生成。

### 新建博客文章

在 `src/content/blog/` 中新建 `.md` 文件，例如 `my-post.md`：

```md
---
title: 文章标题
date: 2026-08-05
description: 一句文章简介。
tags: [Astro, 前端]
---

在这里写正文。支持标准 Markdown。
```

`draft: true` 可让文章不出现在博客列表和最终构建中。

### 新建项目

在 `src/content/projects/` 中新建 `.md` 文件：

```md
---
title: 项目名称
summary: 项目的一句话介绍。
technologies: [Astro, TypeScript]
image: /images/project-shot.png
github: https://github.com/your-name/project
demo: https://project.example.com
featured: true
order: 4
---

## 项目简介

在这里写项目说明。
```

将截图放进 `public/images/`，并将 `image` 指向对应的绝对站内路径。`featured: true` 的项目会出现在首页；`order` 数值越小，排序越靠前。

## 部署到 Vercel

1. 将项目推送至 GitHub。
2. 登录 [Vercel](https://vercel.com)，选择 **Add New → Project** 并导入仓库。
3. Framework Preset 选择 **Astro**（通常会自动识别）。
4. 保持 Build Command 为 `npm run build`，Output Directory 为 `dist`，点击 Deploy。
5. 每次推送到主分支，Vercel 会自动重新部署并提供免费的 `*.vercel.app` 地址。

## 部署到 Cloudflare Pages

1. 将项目推送至 GitHub。
2. 登录 Cloudflare Dashboard，进入 **Workers & Pages → Create application → Pages → Connect to Git**。
3. 选择仓库；Build command 填 `npm run build`，Build output directory 填 `dist`。
4. 保存并部署。之后每次推送都会自动构建，并得到免费的 `*.pages.dev` 地址。

## 自定义域名

在 Vercel 项目的 **Settings → Domains**，或 Cloudflare Pages 项目的 **Custom domains** 中添加你的域名，并按平台提示配置 DNS。完成后，将 `astro.config.mjs` 中的 `site` 更新为这个域名并重新部署。

## 说明

示例中的姓名、邮箱、社交链接、项目链接和项目截图均为占位内容，请在发布前替换为自己的资料。
