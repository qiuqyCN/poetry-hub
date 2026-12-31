# GitHub Actions 自动部署指南（Docker）

本文说明如何通过 GitHub Actions 构建 Docker 镜像并自动部署到 Ubuntu 服务器。每次 push 到 `master` 后，工作流会构建镜像推送到 GitHub Container Registry（GHCR），再通过 SSH 让服务器拉取并启动容器，带健康检查与失败自动回滚。

## 1. 部署架构

```text
push 到 master / 手动触发 workflow
              ↓
GitHub Actions build Job（ubuntu-latest，x86_64）
  docker buildx 构建 Node 26 多阶段镜像
  PUBLIC_SITE_URL 作为构建参数写入
  推送镜像：latest + sha-xxxxxxxxxxxx
              ↓
GitHub Actions deploy Job
  SSH 执行远程部署脚本（读取服务器上的 docker-compose.yml）
              ↓
服务器 /www/wwwroot/poetry-hub
  docker compose pull
  docker compose up -d（容器端口 3000，宿主监听 127.0.0.1:PORT）
  轮询首页做健康检查
  失败则切回上一个成功镜像标签并重启
```

工作流文件：[.github/workflows/deploy.yml](../.github/workflows/deploy.yml)

当前参数约定：

| 项目 | 值 |
| --- | --- |
| 触发分支 | `master`（也支持 Actions 页面手动触发） |
| 服务器登录用户 | `root` |
| 部署目录 | `/www/wwwroot/poetry-hub` |
| 容器 / 服务名 | `poetry-hub` |
| 镜像地址 | `ghcr.io/qiuqycn/poetry-hub` |
| 站点地址 | `https://shici.qiuyun.dev` |
| 镜像平台 | `linux/amd64` |

> 如果服务器是 arm64，请把工作流中的 `platforms` 改为 `linux/arm64`，或使用 arm64 runner 构建。

## 2. 服务器前置准备

如果服务器之前使用 systemd 部署过，请先停用旧服务，避免占用 3000 端口：

```bash
systemctl disable --now poetry-hub || true
```

### 2.1 安装 Docker 和 Compose 插件

```bash
apt update
apt install -y ca-certificates curl gnupg
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg
. /etc/os-release
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu ${UBUNTU_CODENAME:-$VERSION_CODENAME} stable" > /etc/apt/sources.list.d/docker.list
apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
docker compose version
```

### 2.2 准备目录、环境变量与数据库

服务器上只需要以下文件（源码和 `.output` 不需要保留）：

```text
/www/wwwroot/poetry-hub/
├── .env
├── docker-compose.yml   # 需提前手动放到服务器，与仓库保持一致
└── data/
    ├── poetry.db
    └── app.db
```

首次部署前把仓库里的 `docker-compose.yml` 上传到服务器：

```bash
scp docker-compose.yml root@服务器IP:/www/wwwroot/poetry-hub/
```

后续如果修改了 `docker-compose.yml`，需要手动同步到服务器；workflow 不会再上传或覆盖该文件。

`.env` 至少配置：

```env
PUBLIC_SITE_URL=https://shici.qiuyun.dev
PORT=3000
HOST=127.0.0.1

# 可选：宿主机数据目录，挂载到容器 /app/data；默认 /www/wwwroot/poetry-hub/data
DATA_DIR=/www/wwwroot/poetry-hub/data

DEEPSEEK_API_KEY=
RESEND_API_KEY=
MAIL_FROM="诗词文库 <no-reply@qiuyun.dev>"

# 可选：Umami 统计脚本，留空则不加载
NUXT_PUBLIC_UMAMI_SCRIPT_URL=
NUXT_PUBLIC_UMAMI_WEBSITE_ID=
```

说明：

- **容器内数据库路径固定**为 `/app/data/poetry.db` 和 `/app/data/app.db`，由 `docker-compose.yml` 的 `environment` 自动覆盖，`.env` 里的 `POETRY_DB_PATH` / `APP_DATABASE_PATH` 在 Docker 部署下不生效。
- 宿主机数据库放在 `DATA_DIR` 目录下，compose 会挂载整个目录到 `/app/data`。不要单独挂载 `poetry.db` 文件，否则更新数据库后容器可能仍持有旧 inode。
- `PORT` 表示宿主机反向代理监听端口；容器内部始终监听 3000。
- 容器以 `node` 用户（UID 1000）运行。部署脚本会自动执行 `chown -R 1000:1000 "$DATA_DIR"`；如果手动启动，请先执行同样命令，否则 `app.db` 无法写入。
- 下载诗词库可使用项目脚本，例如：

```bash
mkdir -p /www/wwwroot/poetry-hub/data
POETRY_DB_PATH=/www/wwwroot/poetry-hub/data/poetry.db bash scripts/download-poetry-db.sh
```

### 2.3 允许服务器拉取 GHCR 镜像

镜像默认是私有 Package，服务器拉取前需要登录一次：

```bash
docker login ghcr.io -u <你的 GitHub 用户名>
```

密码填写具有 `read:packages` 权限的 GitHub Personal Access Token。登录凭据会保存在 `/root/.docker/config.json`，后续自动部署无需再次登录。

也可以首次 push 后在 GitHub Package 设置中把镜像改为公开，则服务器无需登录即可 `docker pull`。

### 2.4 反向代理

Caddy / Nginx 配置保持不变，把 `shici.qiuyun.dev` 反向代理到 `http://127.0.0.1:3000`。如果修改了 `.env` 的 `PORT`，需要同步修改反向代理上游端口。

防火墙只需放行 22、80、443，不要暴露 3000 端口。

## 3. 生成部署专用 SSH 密钥

在本地执行：

```bash
ssh-keygen -t ed25519 -C "github-actions-poetry-hub" -f ~/.ssh/poetry-hub-deploy
```

把公钥追加到服务器 root：

```bash
cat ~/.ssh/poetry-hub-deploy.pub | ssh root@服务器IP 'mkdir -p /root/.ssh && cat >> /root/.ssh/authorized_keys && chmod 600 /root/.ssh/authorized_keys'
```

测试登录：

```bash
ssh -i ~/.ssh/poetry-hub-deploy root@服务器IP 'docker compose version'
```

## 4. 配置 GitHub Secrets 与 Variables

进入仓库 **Settings → Secrets and variables → Actions**。

### Secrets

| 名称 | 必填 | 说明 |
| --- | --- | --- |
| `SSH_HOST` | 是 | 服务器 IP 或域名 |
| `SSH_PRIVATE_KEY` | 是 | 部署私钥 `~/.ssh/poetry-hub-deploy` 的完整内容 |
| `SSH_PORT` | 否 | SSH 端口，默认 22 |

私钥获取：

```bash
cat ~/.ssh/poetry-hub-deploy
```

### Variables

| 名称 | 必填 | 说明 |
| --- | --- | --- |
| `PUBLIC_SITE_URL` | 否 | 构建时的站点地址，默认 `https://shici.qiuyun.dev` |

说明：

- `PUBLIC_SITE_URL` 在构建阶段写入镜像，影响 canonical、hreflang、Open Graph、JSON-LD。
- 服务器 `.env` 中的 `PUBLIC_SITE_URL` 用于运行时 `sitemap.xml`、`robots.txt` 与找回密码链接。
- 修改域名时两边都要更新，然后重新触发部署。

## 5. 触发部署

1. 向 `master` push 代码，自动触发。
2. 在 GitHub **Actions → Deploy production → Run workflow** 手动触发。

工作流流程：

1. `build` Job：构建镜像并推送到 `ghcr.io/qiuqycn/poetry-hub`，标签为 `latest` 和 `sha-xxxxxxxxxxxx`。
2. `deploy` Job：通过 SSH 执行（使用服务器上已有的 `docker-compose.yml`）：
   - 检查 Docker、Compose、`.env` 与 `docker-compose.yml` 是否就绪
   - 修正 `DATA_DIR` 权限
   - 读取上次成功的镜像标签备用
   - `docker compose pull`
   - `docker compose up -d --remove-orphans`
   - 最多等待约 30 秒请求 `http://127.0.0.1:PORT/` 做健康检查
   - 成功则记录镜像标签到 `.deploy-image-tag` 并清理悬空镜像
   - 失败则打印容器日志，并用上一个标签重新 `docker compose up -d` 回滚，同时 workflow 失败

并发控制：

```yaml
concurrency:
  group: deploy-production
  cancel-in-progress: false
```

连续 push 会排队，不会并发部署。

## 6. 部署后验证

Actions 页面出现 `deploy ok: sha-xxxxxxxxxxxx` 即成功。服务器验证：

```bash
cd /www/wwwroot/poetry-hub
docker compose ps
docker compose logs --tail=100 poetry-hub
curl -I http://127.0.0.1:3000/
```

公网验证：

```bash
curl -I https://shici.qiuyun.dev/
curl -s https://shici.qiuyun.dev/api/poetry/stats | head -c 300
curl -s https://shici.qiuyun.dev/sitemap.xml | head -40
```

## 7. 数据库与 `.env` 更新

自动部署只更新容器镜像和 `docker-compose.yml`，不会修改 `.env` 与 `DATA_DIR` 下的数据库。

- 修改 `.env` 后需要重新创建容器才能加载新环境变量：

```bash
cd /www/wwwroot/poetry-hub
docker compose up -d --force-recreate
```

  注意 `docker compose restart` 不会重新读取 `.env`。

- 更新诗词库后重启容器即可：

```bash
cd /www/wwwroot/poetry-hub
POETRY_DB_PATH=/www/wwwroot/poetry-hub/data/poetry.db bash scripts/download-poetry-db.sh
docker compose up -d --force-recreate
```

- 升级前建议备份账号库：

```bash
docker compose stop poetry-hub
cp -a /www/wwwroot/poetry-hub/data/app.db /www/wwwroot/poetry-hub/data/app.db.bak-$(date +%F)
docker compose start poetry-hub
```

- 新版容器启动时会自动执行数据库迁移。

## 8. 回滚

部署健康检查失败时 workflow 会自动回滚到上一个成功标签。

需要手动回滚时，先查看本地镜像标签：

```bash
docker images ghcr.io/qiuqycn/poetry-hub
```

然后指定标签重新启动：

```bash
cd /www/wwwroot/poetry-hub
IMAGE_TAG=sha-xxxxxxxxxxxx docker compose up -d --force-recreate
```

也可以回退 Git 提交并重新 push，让 Actions 重新构建部署。

## 9. 常见问题

| 现象 | 排查方向 |
| --- | --- |
| `Permission denied (publickey)` | 检查 `SSH_PRIVATE_KEY` 是否为完整私钥，公钥是否已加入 `/root/.ssh/authorized_keys` |
| build 时无法推送 GHCR | 检查仓库 Settings → Actions → General 的 Workflow permissions 是否允许读写，workflow 需要 `packages: write` |
| 服务器 `docker compose pull` 报 `unauthorized` | 在服务器执行 `docker login ghcr.io`，或把 Package 设为公开 |
| 容器启动但接口报数据库不可用 | 检查 `DATA_DIR` 下是否有 `poetry.db`，权限是否为 UID 1000 可读；查看 `docker compose logs poetry-hub` |
| 找不到 `docker compose` 命令 | 安装 `docker-compose-plugin`，不要只安装旧版 `docker-compose` |
| 健康检查失败 | 查看日志；重点检查 `.env` 配置、数据库路径、端口占用、Node 26 镜像是否正常启动 |
| 页面 canonical 指向旧域名 / localhost | 检查 GitHub Variable 与服务器 `.env` 的 `PUBLIC_SITE_URL`，修改后重新部署 |
| 修改 `.env` 没生效 | 执行 `docker compose up -d --force-recreate`，不要只用 `restart` |
| 服务器是 arm64 | 把 workflow 的 `platforms` 改为 `linux/arm64`，或换 arm64 runner |

## 10. 安全建议

- `.env`、数据库、SSH 私钥不要提交到 Git。
- GitHub Secrets 中的私钥仅用于部署，泄露后立即在服务器移除对应公钥并重新生成。
- 容器端口只映射到 `127.0.0.1`，不直接暴露到公网。
- 定期清理旧镜像：

```bash
docker image prune -f
docker image ls ghcr.io/qiuqycn/poetry-hub
```

  清理带标签的旧镜像前确认至少保留最近一个可回滚版本。
