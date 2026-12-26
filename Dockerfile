# syntax=docker/dockerfile:1

FROM node:26-bookworm-slim AS base
ENV TZ=Asia/Shanghai \
    PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH
ARG PNPM_VERSION=12.8.1
RUN npm install -g --allow-scripts=pnpm pnpm@${PNPM_VERSION}

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY nuxt.config.ts tsconfig.json ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM base AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

FROM node:26-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    TZ=Asia/Shanghai \
    HOST=0.0.0.0 \
    PORT=3000 \
    APP_DATABASE_PATH=/app/storage/app.db
COPY --from=build /app/.output ./.output
RUN mkdir -p /app/storage && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
