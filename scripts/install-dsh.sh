#!/usr/bin/env sh
# 神羽·开阳 — DSH / DSH Go 安装脚本
# 用法：sh scripts/install-dsh.sh [profile] [包路径]
#   profile 默认 web；包路径默认 dist/kaiyang-dsh.toolpkg
set -eu

PROFILE="${1:-web}"
PKG="${2:-dist/kaiyang-dsh.toolpkg}"

die() { echo "kaiyang: $*" >&2; exit 1; }

command -v dsh >/dev/null 2>&1 || die "找不到 dsh 命令"
[ -e "$PKG" ] || die "找不到包：$PKG"

TMP=""
cleanup() { [ -n "$TMP" ] && rm -rf "$TMP"; }
trap cleanup EXIT INT TERM

TARGET="$PKG"
if [ -d "$PKG" ]; then
  TARGET=$(cd "$PKG" && pwd)
else
  # DSH 的 parser 只把 .tgz / .tar.gz 当 tarball；这里把 .toolpkg 复制成临时 .tgz。
  TMP=$(mktemp -d)
  cp "$PKG" "$TMP/kaiyang.tgz"
  TARGET="$TMP/kaiyang.tgz"
fi

# 安装前检查包内容。
if [ -f "$TARGET" ]; then
  tar -xOzf "$TARGET" package/package.json >/dev/null 2>&1 || die "包内没有 package/package.json"
  tar -tzf "$TARGET" | grep -q '^package/cordis.patch.yml$' || die "包内没有 cordis.patch.yml"
else
  [ -f "$TARGET/package.json" ] || die "目录里没有 package.json"
  [ -f "$TARGET/cordis.patch.yml" ] || die "目录里没有 cordis.patch.yml"
fi

echo "kaiyang: 检查通过 → 安装到 profile $PROFILE"
dsh plugin --profile "$PROFILE" add "$TARGET"
