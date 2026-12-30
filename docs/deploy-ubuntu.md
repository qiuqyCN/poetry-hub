# Ubuntu 原生部署指南

本文说明如何在 Ubuntu 22.04 / 24.04（x86_64 或 arm64）上直接部署诗词文库，不使用 Docker。

## 1. 服务器要求

- Ubuntu 22.04 LTS 或 24.04 LTS
- 建议 2 核 4G 内存以上，磁盘预留 5GB 以上（诗词库约 914MB，压缩包临时约 406MB）
- 必须使用 **Node.js 26 LTS**（最低 22.13，应用使用内置 `node:sqlite`，禁止使用 Ubuntu apt 自带的低版本 Node）
- 需要 `git`、`curl`、`zstd`、`sha256sum` 与反向代理（Caddy 或 Nginx）

安装基础工具：

```bash
sudo apt update
sudo apt install -y git curl ca-certificates zstd ufw
```

安装 Node.js 26（NodeSource 仓库示例）：

```bash
curl -fsSL https://deb.nodesource.com/setup_26.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # 应为 v26.x
```

安装 pnpm（Node 自带 npm 在部分版本会拦截安装脚本，需允许 pnpm 的脚本）：

```bash
sudo npm install -g --allow-scripts=pnpm pnpm@12.8.1
pnpm -v
```

> 也可以使用 nvm / fnm 安装 Node 26；下文 systemd 示例假定 Node 位于 `/usr/bin/node`，如路径不同请用 `which node` 的结果替换 `ExecStart`。

## 2. 创建部署用户与获取代码

```bash
sudo useradd --create-home --shell /bin/bash poetry
sudo mkdir -p /opt/poetry-hub
sudo chown -R poetry:poetry /opt/poetry-hub

sudo -u poetry -H bash -lc '
  cd /opt/poetry-hub &&
  git clone https://github.com/qiuqyCN/poetry-hub.git .
'
```

## 3. 下载诗词数据库

使用仓库自带脚本下载官方 v0.8.0 数据库并校验：

```bash
sudo -u poetry -H bash -lc '
  cd /opt/poetry-hub &&
  mkdir -p data &&
  bash scripts/download-poetry-db.sh
'
```

脚本行为：

- 从 `https://github.com/palemoky/chinese-poetry-api/releases/download/v0.8.0` 下载 `checksums.txt` 与 `poetry.db.zst`（约 406MB）
- 用 `sha256sum` 校验后解压到 `data/poetry.db`（约 914MB）
- **不需要** `poetry-vectors.db`（语义检索已移除）
- 数据库以只读方式打开，应保持普通用户可读（`chmod 644 data/poetry.db`）

如需升级诗词库版本：`POETRY_DB_VERSION=v0.9.0 bash scripts/download-poetry-db.sh`。

## 4. 配置环境变量

项目不会提交 `.env`，从 `.env.example` 复制并填写：

```bash
sudo -u poetry -H bash -lc '
  cd /opt/poetry-hub &&
  cp .env.example .env &&
  chmod 600 .env
'
sudo -u poetry nano /opt/poetry-hub/.env
```

必须确认的配置：

| 变量 | 说明 |
| --- | --- |
| `PUBLIC_SITE_URL` | 站点对外访问地址，例如 `https://poetry.example.com`，用于找回密码链接、canonical、hreflang、分享链接、`robots.txt` 与 `sitemap.xml`。请在 `pnpm build` 之前设置好 |
| `PORT` / `HOST` | 应用监听端口与地址，默认 `3000` / `127.0.0.1`，由反向代理转发 |
| `POETRY_DB_PATH` | 诗词数据库路径，默认 `data/poetry.db`；可填绝对路径，例如 `/www/data/poetry.db` |
| `APP_DATABASE_PATH` | 账号、收藏、笔记与赏析缓存数据库路径，默认 `data/app.db`；可填绝对路径，例如 `/www/data/app.db`，目录不存在会自动创建，需对运行服务的用户可写 |
| `DEEPSEEK_API_KEY` 等 | 译文赏析密钥，不填则功能显示「暂未开放」 |
| `INSIGHT_GUEST_LIMIT` / `INSIGHT_USER_LIMIT` / `INSIGHT_DAILY_LIMIT` | DeepSeek 调用限制，默认游客 3 次/小时/IP、登录用户 10 次/小时/账号、全站 200 次/24 小时 |
| `RESEND_API_KEY` / `MAIL_FROM` | 找回密码邮件（Resend）配置，不填密钥时生产环境只记录重置链接日志不会发信；`MAIL_FROM` 需为 Resend 已验证域名下的发件地址 |

安全注意事项：

- 不要把 `.env`、API Key、Resend 密钥提交到 Git 或发到聊天记录中（`.gitignore` 已忽略 `.env` 与 `.env.*`，仅保留 `.env.example`）
- 若部署后修改域名，重新执行 `pnpm build` 并重启服务（或同时在 systemd 中设置 `NUXT_PUBLIC_SITE_URL` 为新的地址）

## 5. 安装依赖并构建

```bash
sudo -u poetry -H bash -lc '
  cd /opt/poetry-hub &&
  pnpm install --frozen-lockfile &&
  pnpm build
'
```

构建产物在 `/opt/poetry-hub/.output`，运行只需要 Node 与 `.output`，但仍需保留 `data/` 与 `.env`。

首次手动验证：

```bash
sudo -u poetry -H bash -lc '
  cd /opt/poetry-hub &&
  set -a && . ./.env && set +a &&
  node .output/server/index.mjs
'
```

另开终端验证：

```bash
curl -I http://127.0.0.1:3000
curl -s http://127.0.0.1:3000/api/poetry/stats | head -c 300
curl -s "http://127.0.0.1:3000/api/poetry/poems/320855?lang=zh-Hant" | head -c 300
curl -s http://127.0.0.1:3000/robots.txt
```

## 6. 配置 systemd 常驻服务

创建 `/etc/systemd/system/poetry-hub.service`：

```ini
[Unit]
Description=Poetry Hub (Nuxt)
After=network.target

[Service]
Type=simple
User=poetry
Group=poetry
WorkingDirectory=/opt/poetry-hub
Environment=NODE_ENV=production
EnvironmentFile=/opt/poetry-hub/.env
ExecStart=/usr/bin/node /opt/poetry-hub/.output/server/index.mjs
Restart=on-failure
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

启动并设置开机自启：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now poetry-hub
sudo systemctl status poetry-hub
```

说明：systemd 通过 `EnvironmentFile` 读取 `.env`，因此无需 `dotenv`；`.env` 中带空格的值已用双引号包裹（如 `MAIL_FROM`），可直接被 systemd 解析。

## 7. 配置反向代理与 HTTPS

应用只监听 `127.0.0.1:3000`，由 Caddy 或 Nginx 提供 80/443。

### 方案 A：Caddy（自动申请续期证书，推荐）

```bash
sudo apt install -y caddy
```

编辑 `/etc/caddy/Caddyfile`：

```caddyfile
poetry.example.com {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3000 {
        header_up X-Forwarded-For {remote_host}
    }
}
```

```bash
sudo systemctl reload caddy
```

### 方案 B：Nginx + Certbot

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

`/etc/nginx/sites-available/poetry-hub`：

```nginx
server {
    listen 80;
    server_name poetry.example.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/poetry-hub /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d poetry.example.com
```

## 8. 防火墙

```bash
sudo ufw status verbose
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```

如使用云服务器安全组，同样只放行 22、80、443 入站，无需开放 3000。

## 9. 查看日志

```bash
# 实时日志
sudo journalctl -u poetry-hub -f

# 最近 200 行
sudo journalctl -u poetry-hub -n 200 --no-pager

# 最近 10 分钟
sudo journalctl -u poetry-hub --since "10 minutes ago"

# 仅错误级别
sudo journalctl -u poetry-hub -p err -n 100 --no-pager
```

## 10. 升级应用

```bash
sudo -u poetry -H bash -lc '
  cd /opt/poetry-hub &&
  git pull &&
  pnpm install --frozen-lockfile &&
  pnpm build
'
sudo systemctl restart poetry-hub
sudo systemctl status poetry-hub --no-pager
```

账号、收藏、足迹、笔记与赏析缓存保存在 `/opt/poetry-hub/data/app.db`，升级代码不会丢失。升级前可备份：

```bash
sudo systemctl stop poetry-hub
sudo -u poetry cp -a /opt/poetry-hub/data/app.db /opt/poetry-hub/data/app.db.bak-$(date +%F)
sudo systemctl start poetry-hub
```

### GitHub Actions 自动部署

仓库已提供 `.github/workflows/deploy.yml`，每次 push 到 `master` 或手动触发时，会在 GitHub Actions 构建 `.output` 并通过 SSH 发布到服务器。

当前工作流参数：

- 服务器登录用户：`root`
- 部署目录：`/www/wwwroot/poetry-hub`
- systemd 服务名：`poetry-hub`
- 线上域名：`https://shichi.qiuyun.dev`
- 只替换 `.output`，服务器上的 `data/` 与 `.env` 不会被覆盖

需要在 GitHub 仓库的 Settings → Secrets and variables → Actions 中添加：

| Secret | 说明 |
| --- | --- |
| `SSH_HOST` | 服务器 IP 或域名 |
| `SSH_PRIVATE_KEY` | 服务器 `root` 的 SSH 私钥 |
| `SSH_PORT` | 可选，SSH 端口，默认 22 |
| `PUBLIC_SITE_URL`（Variable，可选） | 覆盖默认的 `https://shichi.qiuyun.dev` |

服务器一次性准备：

1. 确认已安装 `rsync`：`sudo apt install -y rsync`
2. 确认 `/www/wwwroot/poetry-hub/.env` 已配置，`data/poetry.db` 与 `data/app.db` 已存在
3. 确认 `systemctl status poetry-hub` 可正常启动
4. 把对应的 SSH 公钥加入 `/root/.ssh/authorized_keys`

部署流程会在上传到 `.output-next` 后停止服务、替换 `.output`、启动服务并访问本机首页做健康检查；检查失败会自动回滚到上一版 `.output`。

## 11. 更新诗词数据库

```bash
sudo -u poetry -H bash -lc '
  cd /opt/poetry-hub &&
  cp -a data/poetry.db data/poetry.db.bak-$(date +%F) &&
  bash scripts/download-poetry-db.sh
'
sudo systemctl restart poetry-hub
```

服务重启后会自动重新打开新的数据库文件并清空内存缓存；确认新库正常后可删除旧备份以释放空间。

## 12. 常见问题

- **Node 版本过低 / `node:sqlite` 报错**：执行 `node -v` 确认是 v26.x（至少 v22.13），不要使用 Ubuntu apt 安装的旧版本 Node。
- **接口返回「诗词数据暂时不可用」**：确认 `/opt/poetry-hub/data/poetry.db` 存在且部署用户可读，或重新运行下载脚本。
- **接口返回「诗词数据版本不兼容」**：数据库表结构过旧，请下载与项目匹配的 `poetry.db` 版本。
- **端口 3000 被占用**：修改 `.env` 的 `PORT`，重启服务，并同步修改反向代理的上游地址。
- **生成的 sitemap / canonical 链接是 localhost**：检查 `.env` 的 `PUBLIC_SITE_URL`，修改后重新 `pnpm build` 并重启服务。
- **找回密码收不到邮件**：检查 `RESEND_API_KEY` 是否有效、`MAIL_FROM` 是否为 Resend 已验证域名下的发件地址；未配置密钥时生产环境只在日志中记录重置链接，可用 `journalctl -u poetry-hub` 查看。
- **译文赏析显示暂未开放**：检查 `.env` 是否填写 `DEEPSEEK_API_KEY`，修改后重启服务。
- **页面全部变成简体 / 繁体切换无效**：确认反向代理没有改写路径前缀，繁体地址形如 `https://poetry.example.com/zh-Hant/poems`。
