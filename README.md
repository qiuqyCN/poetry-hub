# 诗词文库

中国古典诗词文库，Nuxt 4 全栈应用。数据来自开源项目 chinese-poetry，所有诗词接口直接只读查询本地 `poetry.db`，支持简体 / 繁体双语与全站国际化。

## 环境要求

- Node.js 26 LTS（最低 22.13，`node:sqlite` 需要内置 SQLite 支持，Ubuntu 请勿使用系统 apt 的低版本 Node）
- pnpm
- 本地诗词数据库文件 `data/poetry.db`（约 914MB）

## 获取诗词数据库

数据库来自官方发布页（默认 v0.8.0），只下载主库 `poetry.db.zst`，不需要 `poetry-vectors.db`：

```bash
# Linux / macOS（需 curl、zstd、sha256sum）
bash scripts/download-poetry-db.sh

# 可选：指定版本或自定义保存路径
POETRY_DB_VERSION=v0.8.0 POETRY_DB_PATH=/opt/poetry-hub/data/poetry.db bash scripts/download-poetry-db.sh
```

脚本会下载 `checksums.txt`、校验压缩包 SHA-256 并解压到 `data/poetry.db`。Windows 可手动从 Release 下载 `poetry.db.zst` 与 `checksums.txt`，校验后解压到 `data/poetry.db`。

## 本地开发

```bash
pnpm install
pnpm dev
```

访问 http://localhost:3000（繁体为 http://localhost:3000/zh-Hant）。

## 功能与结构

- **诗词浏览**：`/poems` 支持朝代、体裁、作者与关键词（范围可选全部 / 题目 / 诗句）组合筛选；有筛选时仍可继续翻页，无关键词时使用游标分页；`/types/[id]`、`/dynasties/[id]` 同样支持筛选与关键词。
- **诗词详情**：`/poems/{id}`，简繁共用同一 id，按当前语言读取对应表正文；支持收藏、同作者随机抽诗与个人笔记。
- **检索**：`/search` 支持全部 / 题目 / 正文 / 作者四类检索与朝代筛选；≥3 字使用 FTS5（trigram + BM25 加权），1–2 字使用 LIKE 兜底，按标题完全匹配、词牌前缀、标题包含、作者匹配、正文包含、名篇加成分级排序。
- **作者与分类**：`/authors` 支持姓名与朝代筛选；`/dynasties`、`/types` 展示统计与作品列表。
- **飞花令**：`/feihualing` 输入一个汉字，随机抽取含该字的诗词并高亮。
- **账号**：注册、登录、收藏、浏览足迹、笔记、修改昵称与密码、邮箱找回密码；收藏等数据按 `poem:{id}` 存储，简繁切换时自动展示对应语言版本。
- **译文赏析**：详情页按需调用 DeepSeek 生成白话译文、赏析与字词注释；缓存统一按 `poem:{id}` 保存简体内容，繁体请求在响应时实时转换。
- **国际化**：默认简体无前缀，繁体使用 `/zh-Hant/...`；页面文案、API 数据、日期数字、SEO hreflang 与 sitemap 均为双语；未调用旧版详情地址，`/poems/{id}` 直接按 id 查询。

## 环境变量

复制 [.env.example](./.env.example) 为 `.env` 后按需修改（`.env` 已被 Git 忽略，请勿提交真实密钥）：

```bash
cp .env.example .env
```

常用变量：

| 变量 | 说明 |
| --- | --- |
| `PUBLIC_SITE_URL` | 站点公开地址，用于 canonical、sitemap、robots.txt 与分享链接；建议在 `pnpm build` 前配置 |
| `PORT` / `HOST` | 应用监听端口与地址，默认 `3000` / `127.0.0.1` |
| `POETRY_DB_PATH` | 诗词数据库路径，默认 `data/poetry.db`，支持绝对路径如 `/www/data/poetry.db` |
| `APP_DATABASE_PATH` | 账号与缓存数据库路径，默认 `data/app.db`，支持绝对路径如 `/www/data/app.db` |
| `NUXT_PUBLIC_UMAMI_SCRIPT_URL` / `NUXT_PUBLIC_UMAMI_WEBSITE_ID` | Umami 统计脚本地址与站点 ID；留空则不加载统计脚本，运行时可配置 |
| `DEEPSEEK_API_KEY` 等 | 译文赏析配置；不填时详情页显示「暂未开放」，已缓存内容仍可展示 |
| `RESEND_API_KEY` / `MAIL_FROM` | 找回密码邮件（Resend）配置；不填密钥时开发环境返回重置链接，生产环境只记录日志 |

配置 `DEEPSEEK_API_KEY` 后，调用限制可通过环境变量调整：游客每 IP 每小时 `INSIGHT_GUEST_LIMIT`（默认 3）、登录用户每账号每小时 `INSIGHT_USER_LIMIT`（默认 10）、全站 24 小时滚动上限 `INSIGHT_DAILY_LIMIT`（默认 200）；缓存命中不占额度。

## 生产构建

```bash
pnpm install
pnpm build
node .output/server/index.mjs
```

完整 Ubuntu 原生部署（Node 26、下载诗词库、systemd、Caddy/Nginx HTTPS、防火墙、日志、升级与数据库更新）见 [docs/deploy-ubuntu.md](./docs/deploy-ubuntu.md)；推荐的自动部署方式为 Docker + GitHub Actions（push `master` 后自动构建镜像推送 GHCR，服务器拉取启动并带健康检查与失败回滚），详见 [docs/deploy-github-actions.md](./docs/deploy-github-actions.md)。

## SEO 与图标

- `robots.txt` 与 `sitemap.xml` 由服务端动态生成，自动使用 `PUBLIC_SITE_URL`；`sitemap.xml` 是 sitemap 索引，指向 `sitemap-pages.xml`（静态入口、朝代 / 体裁、全部作者页）与按每片 2 万首划分的 `sitemap-poems.xml?page=N`（全部诗词详情页），每首诗生成简繁双语 URL 及 `xhtml:link` 互指，并附带基于诗词库文件修改时间的 `lastmod`。
- 全站页面输出 canonical、hreflang、Open Graph / Twitter Card 元信息；诗词详情、作者、朝代、体裁页附带 JSON-LD 结构化数据，各主要页面附带 `BreadcrumbList` 面包屑结构化数据。
- 个人中心、登录、找回 / 重置密码、搜索结果页以及带关键词的作者搜索页设置为 `noindex`。
- 站点图标位于 `public/`：`favicon.ico`、`favicon.svg`、`apple-touch-icon.png`、`android-chrome-192x192.png`、`android-chrome-512x512.png` 与 `site.webmanifest`，分享封面为 `og-image.png`。
