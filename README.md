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

## 生产构建

```bash
pnpm build
pnpm preview
```
