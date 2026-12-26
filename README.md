# 诗词文库

中国古典诗词文库，Nuxt 4 全栈应用。数据来自开源项目 chinese-poetry，后端直接使用官方镜像 `palemoky/chinese-poetry-api`。

## 启动诗词 API

```bash
docker compose up -d
```

- 使用官方镜像，端口仅绑定本机 `127.0.0.1:1279`
- 数据持久化在 `./data`，首次启动会自动下载诗词数据库
- 可用环境变量 `POETRY_API_BASE` 覆盖 Nitro 代理访问的上游地址（默认 `http://127.0.0.1:1279`）

## 本地开发

```bash
pnpm install
pnpm dev
```

访问 http://localhost:3000。

## 账号与数据

- 账号数据保存在 `./storage/app.db`（SQLite，首次访问自动建表），可用环境变量 `APP_DATABASE_PATH` 指定其他路径
- 支持注册、登录、收藏、浏览足迹、笔记、修改昵称与密码、邮箱找回密码
- 邮箱找回密码依赖 SMTP，相关环境变量（未配置时开发环境会在接口中返回重置链接便于调试）：

```bash
SMTP_HOST=smtp.example.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=no-reply@example.com
SMTP_PASS=your-password
MAIL_FROM=诗词文库 <no-reply@example.com>
PUBLIC_SITE_URL=https://your-domain.example
```

### 译文赏析

诗词详情页支持按需生成 AI 译文、赏析与字词注释，结果缓存在应用库的 `poem_insights` 表中，缓存命中不会重复调用模型。需配置 DeepSeek：

```bash
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
DEEPSEEK_TIMEOUT_MS=45000
INSIGHT_DAILY_LIMIT=300
```

- 未配置 `DEEPSEEK_API_KEY` 时详情页会提示「译文赏析暂未开放」，已缓存内容仍可正常展示
- 游客按 IP 限 3 次/小时，登录用户按账号限 20 次/小时，另有全局 24 小时滚动保护上限 `INSIGHT_DAILY_LIMIT`（默认 300）；缓存命中不占额度

## 生产构建

```bash
pnpm build
pnpm preview
```

## Docker 部署

应用镜像基于 `node:26-bookworm-slim` 多阶段构建，可通过 Docker Compose 与诗词 API 一起启动：

```bash
docker compose up -d --build
```

- `app` 监听 `127.0.0.1:3000`，可用环境变量 `APP_PORT` 覆盖映射到宿主机的端口
- 账号数据保存在命名卷 `poetry-storage` 中（容器内 `/app/storage/app.db`），避免宿主机目录权限问题
- `POETRY_API_BASE` 在 Compose 内已指向 `http://poetry-api:1279`
- SMTP 与 `PUBLIC_SITE_URL` 等变量会从宿主机环境或 `.env` 文件透传给容器
