#!/usr/bin/env bash
# 下载并校验官方诗词数据库 poetry.db（来自 chinese-poetry-api GitHub Releases）
# 只下载诗词主库，不下载 poetry-vectors.db（语义检索已移除，不需要它）
set -euo pipefail

VERSION="${POETRY_DB_VERSION:-v0.8.0}"
REPO="palemoky/chinese-poetry-api"
BASE_URL="https://github.com/${REPO}/releases/download/${VERSION}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
DATA_DIR="${POETRY_DATA_DIR:-${PROJECT_DIR}/data}"
TARGET="${POETRY_DB_PATH:-${DATA_DIR}/poetry.db}"
ARCHIVE="poetry.db.zst"

if [ "$(id -u)" -eq 0 ]; then
  echo "不建议以 root 直接运行；请使用部署用户运行本脚本。" >&2
fi

if ! command -v curl >/dev/null 2>&1; then
  echo "缺少 curl，请先安装：sudo apt install -y curl" >&2
  exit 1
fi

if ! command -v sha256sum >/dev/null 2>&1; then
  echo "缺少 sha256sum，请先安装：sudo apt install -y coreutils" >&2
  exit 1
fi

if ! command -v zstd >/dev/null 2>&1; then
  echo "缺少 zstd，请先安装：sudo apt install -y zstd" >&2
  exit 1
fi

mkdir -p "$(dirname "${TARGET}")"
TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/poetry-db.XXXXXX")"
cleanup() {
  rm -rf "${TMP_DIR}"
}
trap cleanup EXIT

echo "==> 下载校验文件 checksums.txt (${VERSION})"
curl -fL --retry 3 --retry-delay 2 -o "${TMP_DIR}/checksums.txt" "${BASE_URL}/checksums.txt"

EXPECTED="$(awk '$2 == "poetry.db.zst" { print $1 }' "${TMP_DIR}/checksums.txt")"
if [ -z "${EXPECTED}" ]; then
  echo "未能从 checksums.txt 中读取 poetry.db.zst 的校验值" >&2
  exit 1
fi

echo "==> 下载 ${ARCHIVE}（约 406MB，请耐心等待）"
curl -fL --retry 3 --retry-delay 2 -o "${TMP_DIR}/${ARCHIVE}" "${BASE_URL}/${ARCHIVE}"

echo "==> 校验 SHA-256"
ACTUAL="$(sha256sum "${TMP_DIR}/${ARCHIVE}" | awk '{ print $1 }')"
if [ "${ACTUAL}" != "${EXPECTED}" ]; then
  echo "校验失败：期望 ${EXPECTED}，实际 ${ACTUAL}" >&2
  exit 1
fi

echo "==> 解压到 ${TARGET}（约 914MB）"
zstd -d -f "${TMP_DIR}/${ARCHIVE}" -o "${TMP_DIR}/poetry.db"
chmod 644 "${TMP_DIR}/poetry.db"
mv -f "${TMP_DIR}/poetry.db" "${TARGET}"

echo "==> 完成：${TARGET}"
ls -lh "${TARGET}"
echo "提示：如应用正在运行，请重启服务以重新读取数据库（systemctl restart poetry-hub）。"
