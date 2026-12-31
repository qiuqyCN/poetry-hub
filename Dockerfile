# syntax=docker/dockerfile:1

FROM node:26-bookworm AS builder

ARG PUBLIC_SITE_URL=https://shici.qiuyun.dev
ENV PUBLIC_SITE_URL=${PUBLIC_SITE_URL} \
    NUXT_TELEMETRY_DISABLED=1

RUN npm install -g pnpm@12.8.1

WORKDIR /app

# postinstall 会执行 nuxt prepare，需要完整项目文件
COPY . .

RUN pnpm install --frozen-lockfile \
    && pnpm build

FROM node:26-bookworm-slim AS runner

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    POETRY_DB_PATH=/app/data/poetry.db \
    APP_DATABASE_PATH=/app/data/app.db

WORKDIR /app

COPY --from=builder --chown=node:node /app/.output ./.output

RUN mkdir -p /app/data && chown -R node:node /app/data

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then((res) => { if (!res.ok) process.exit(1) }).catch(() => process.exit(1))"

CMD ["node", ".output/server/index.mjs"]
