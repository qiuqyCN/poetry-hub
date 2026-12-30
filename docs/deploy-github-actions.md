# GitHub Actions 自动部署指南

本文说明如何通过 GitHub Actions 将诗词文库自动部署到 Ubuntu 服务器。项目不使用 Docker；工作流在 GitHub 托管运行器上构建 `.output`，再通过 SSH + rsync 发布到服务器并由 systemd 重启服务。

## 1. 部署架构

```text
push 到 master / 手动触发 workflow
              ↓
GitHub Actions 运行器（ubuntu-latest，x86_64）
  Node.js 26 + pnpm 12.8.1
  pnpm install --frozen-lockfile
  PUBLIC_SITE_URL=... pnpm build
  上传 .output artifact
              ↓
SSH + rsync 上传到服务器 /www/wwwroot/poetry-hub/.output-next
              ↓
服务器执行远程脚本
  停止 poetry-hub 服务
  备份当前 .output → .output.prev
  .output-next → .output
  启动 poetry-hub 服务
  轮询本机首页做健康检查
  失败则自动换回 .output.prev 并重启
```

工作流文件：[.github/workflows/deploy.yml](../.github/workflows/deploy.yml)

当前参数约定：

| 项目 | 值 |
| --- | --- |
| 触发分支 | `master`（也支持 Actions 页面手动触发） |
| 服务器登录用户 | `root` |
| 部署目录 | `/www/wwwroot/poetry-hub` |
| systemd 服务名 | `poetry-hub` |
| 站点地址 | `https://shichi.qiuyun.dev` |
| 服务器要求 | Ubuntu、x86_64、已安装 Node.js 与 rsync |

> 如果服务器是 arm64，GitHub 默认 `ubuntu-latest`（x86_64）构建的产物可能不兼容，请改用 arm64 runner，或改为在服务器本地执行 `pnpm build`。

## 2. 服务器前置准备

如果还没有部署过应用，请先按 [Ubuntu 原生部署指南](./deploy-ubuntu.md) 完成 Node.js 26、诗词数据库、`.env`、systemd 服务和反向代理的准备。接入自动部署前，确认以下条件：

1. 服务器已安装 `rsync`：

```bash
apt update
apt install -y rsync
```

2. 部署目录存在，且 `.env`、诗词库和账号库已准备好：

```text
/www/wwwroot/poetry-hub/
├── .env
├── data/
│   ├── poetry.db
│   └── app.db
├── .output/
└── server/
```

`.env` 至少确认以下配置：

```env
PUBLIC_SITE_URL=https://shichi.qiuyun.dev
PORT=3000
HOST=127.0.0.1

# 可选：将数据库放到其他目录
POETRY_DB_PATH=/www/data/poetry.db
APP_DATABASE_PATH=/www/data/app.db
```

3. systemd 服务已配置（如果还没有创建，按下面步骤创建后即可）：

```bash
systemctl status poetry-hub --no-pager
```

服务文件应满足：

- `WorkingDirectory=/www/wwwroot/poetry-hub`
- `EnvironmentFile=/www/wwwroot/poetry-hub/.env`
- `ExecStart=/usr/bin/node /www/wwwroot/poetry-hub/.output/server/index.mjs`

如果还没有创建 systemd 服务，先确认 Node 可执行文件路径：

```bash
command -v node
node -v
```

正常应为 `/usr/bin/node` 且版本为 v26.x；如果通过 nvm 等方式安装，请把下面 `ExecStart` 中的 `/usr/bin/node` 替换为实际路径。

在服务器上以 root 执行，创建 `/etc/systemd/system/poetry-hub.service`：

```bash
cat > /etc/systemd/system/poetry-hub.service <<'EOF'
[Unit]
Description=Poetry Hub (Nuxt)
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/www/wwwroot/poetry-hub
Environment=NODE_ENV=production
EnvironmentFile=/www/wwwroot/poetry-hub/.env
ExecStart=/usr/bin/node /www/wwwroot/poetry-hub/.output/server/index.mjs
Restart=on-failure
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable poetry-hub
```

此时如果还没有 `.output/server/index.mjs`，不需要手动启动服务，直接触发 GitHub Actions 部署即可；工作流会在上传 `.output` 后执行 `systemctl start poetry-hub`。

首次部署后可查看服务状态与日志：

```bash
systemctl status poetry-hub --no-pager
journalctl -u poetry-hub -n 50 --no-pager
```

4. 确认服务器 `curl` 可用：

```bash
curl --version
```

> 自动部署只替换 `/www/wwwroot/poetry-hub/.output`，不会覆盖 `.env`、`data/poetry.db`、`data/app.db` 或其他文件。

## 3. 生成部署专用 SSH 密钥

建议为 GitHub Actions 单独生成一对密钥，不要使用个人日常登录密钥。

在本地（或服务器）执行：

```bash
ssh-keygen -t ed25519 -C "github-actions-poetry-hub" -f ~/.ssh/poetry-hub-deploy
```

会生成：

- 私钥：`~/.ssh/poetry-hub-deploy`
- 公钥：`~/.ssh/poetry-hub-deploy.pub`

把公钥追加到服务器的 `/root/.ssh/authorized_keys`：

```bash
ssh root@服务器IP 'mkdir -p /root/.ssh && chmod 700 /root/.ssh'
cat ~/.ssh/poetry-hub-deploy.pub | ssh root@服务器IP 'cat >> /root/.ssh/authorized_keys && chmod 600 /root/.ssh/authorized_keys'
```

验证密钥登录正常：

```bash
ssh -i ~/.ssh/poetry-hub-deploy root@服务器IP 'systemctl status poetry-hub --no-pager'
```

## 4. 配置 GitHub Secrets 与 Variables

进入 GitHub 仓库：**Settings → Secrets and variables → Actions**。

### Secrets

| 名称 | 必填 | 说明 |
| --- | --- | --- |
| `SSH_HOST` | 是 | 服务器 IP 或域名 |
| `SSH_PRIVATE_KEY` | 是 | 上面生成的部署私钥 `~/.ssh/poetry-hub-deploy` 的完整内容（包含 BEGIN/END 行） |
| `SSH_PORT` | 否 | SSH 端口，不填默认 22 |

### Variables

| 名称 | 必填 | 说明 |
| --- | --- | --- |
| `PUBLIC_SITE_URL` | 否 | 覆盖构建时的站点地址，默认 `https://shichi.qiuyun.dev` |

说明：

- `PUBLIC_SITE_URL` 用于构建时写入 canonical、hreflang、Open Graph、JSON-LD 等页面元信息。
- 服务器上 `.env` 中的 `PUBLIC_SITE_URL` 仍需要单独配置，用于 `sitemap`、`robots.txt`、找回密码链接及运行时读取。
- 修改域名时，GitHub Variable 和服务器 `.env` 两边都需要更新，然后重新触发部署。

私钥内容获取方式：

```bash
cat ~/.ssh/poetry-hub-deploy
```

整段复制到 GitHub Secret `SSH_PRIVATE_KEY`，注意不要把私钥提交进仓库或发送到聊天记录。

## 5. 触发部署

支持两种方式：

1. 向 `master` 分支 push 代码，自动触发。
2. 在 GitHub 仓库 **Actions → Deploy production → Run workflow** 手动触发。

部署过程：

1. `build` Job 安装依赖并构建 `.output`，上传 artifact。
2. `deploy` Job 下载 artifact，通过 SSH 上传到 `/www/wwwroot/poetry-hub/.output-next/`。
3. 远程脚本停止 `poetry-hub` 服务，把旧 `.output` 备份为 `.output.prev`，替换新 `.output`，启动服务。
4. 脚本最多等待约 20 秒请求本机首页，检查服务是否恢复。
5. 成功时删除 `.output.prev` 并输出 `deploy ok`；失败时自动恢复 `.output.prev` 并重新启动旧版本，同时让 workflow 失败。

工作流设置了并发锁：

```yaml
concurrency:
  group: deploy-production
  cancel-in-progress: false
```

连续 push 时会排队，不会同时部署。

## 6. 部署后验证

在 Actions 页面确认 `Deploy production` 成功，且远程步骤出现：

```text
deploy ok
```

在服务器上验证：

```bash
systemctl status poetry-hub --no-pager
journalctl -u poetry-hub -n 50 --no-pager
curl -I http://127.0.0.1:3000/
curl -s http://127.0.0.1:3000/api/poetry/stats | head -c 300
```

公网验证：

```bash
curl -I https://shichi.qiuyun.dev/
curl -s https://shichi.qiuyun.dev/robots.txt
```

## 7. 数据库与 `.env` 更新

自动部署只替换代码产物 `.output`，不会修改数据文件和环境变量：

- 更新 `.env`：直接在服务器修改 `/www/wwwroot/poetry-hub/.env`，然后执行 `systemctl restart poetry-hub`。仅修改 `.env` 不会触发 GitHub Actions 部署。
- 更新诗词库：登录服务器执行 `scripts/download-poetry-db.sh`（可通过 `POETRY_DB_PATH` 指定路径），再重启 `poetry-hub`。
- 账号库与赏析缓存：如果使用 `APP_DATABASE_PATH` 自定义了路径，保持该路径稳定；部署只替换 `.output`，不会影响数据库。
- 版本部署会自动执行数据库结构迁移（如账号记录迁移、赏析缓存迁移），重要升级前建议备份：

```bash
systemctl stop poetry-hub
cp -a /www/wwwroot/poetry-hub/data/app.db /www/wwwroot/poetry-hub/data/app.db.bak-$(date +%F)
systemctl start poetry-hub
```

## 8. 手动回滚

正常部署失败时 workflow 会自动回滚到 `.output.prev`。如果发布后发现业务问题需要手工回滚，可以：

1. 在本地回退到上一个可用提交并 push 到 `master`，让 Actions 重新部署；或
2. 如有备份的 `.output`，手动恢复后重启服务：

```bash
systemctl stop poetry-hub
mv /www/wwwroot/poetry-hub/.output /www/wwwroot/poetry-hub/.output.bad
mv /www/wwwroot/poetry-hub/.output.prev /www/wwwroot/poetry-hub/.output
systemctl start poetry-hub
```

> `.output.prev` 只在部署失败的回滚窗口内存在，部署成功后会被删除。

## 9. 常见问题

| 现象 | 排查方向 |
| --- | --- |
| `Permission denied (publickey)` | 检查 `SSH_PRIVATE_KEY` 是否为完整私钥、公钥是否已加入 `/root/.ssh/authorized_keys`、`SSH_USER` 是否确实为 root（工作流固定使用 root） |
| `ssh-keyscan` 失败或连接超时 | 检查 `SSH_HOST`、`SSH_PORT`、服务器安全组是否放行 22 端口，以及 GitHub Actions 到服务器的网络连通性 |
| `rsync: command not found` | 在服务器执行 `apt install -y rsync` |
| `Unit poetry-hub.service not found` | 确认 systemd 服务名和文件是否已创建并 `systemctl daemon-reload` |
| `health check failed` | 查看 `journalctl -u poetry-hub -n 100`；确认服务可启动、`.env` 的 `PORT` 与远程检查一致、首页返回 200；Node 版本是否为 26 |
| 页面 canonical / sitemap 指向 localhost 或旧域名 | 检查 GitHub Variable `PUBLIC_SITE_URL` 与服务器 `.env` 的 `PUBLIC_SITE_URL`，修改后重新部署/重启 |
| 修改 `.env` 没生效 | 部署脚本只会重启服务，不会自动加载新 `.env`；需要手动 `systemctl restart poetry-hub`，或者重新触发一次部署 |
| 服务器是 arm64 | 默认工作流在 x86_64 runner 构建，需改用 arm64 runner 或服务器本地构建 |

## 10. 安全建议

- `.env`、数据库备份、SSH 私钥不要提交到 Git。
- GitHub Secrets 中的部署私钥应仅用于部署，并可在服务器上限制来源或使用专用账号/密钥。
- 服务器防火墙只放行 22、80、443；应用端口 `127.0.0.1:3000` 不直接暴露到公网。
- 如果暴露了私钥或 API Key，应及时在服务器/GitHub/Resend/DeepSeek 后台轮换。
