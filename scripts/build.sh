#!/usr/bin/env bash
# 串行化站点构建，并给本机构建加上硬内存上限。
#
# 背景：并行 agent 各自跑 `pnpm build`，两三个 4–6GB 的构建叠在一起会把
# 15GB 内存压满，内核可能先杀掉 gnome-shell（2026-12 整机 swap 假死）。
# 现在三件事一起做：
#   1. flock 保证同一台机器上只有一个构建；
#   2. 构建前检查 MemAvailable，预算不够直接拒绝，并列出当前占用最高的进程；
#   3. 本机用 user systemd 的 transient scope 给整棵构建进程树加 MemoryMax，
#      MemorySwapMax=0：超限只会杀掉构建，不会把桌面/sshd 一起拖进 swap。
#      CI（GitHub Actions）没有 user systemd，自动回退为普通构建。
#
# 内存口径（经 2026-12-26 本机实测，`.vuepress/plugins/build-memory.ts` 会打印
# Node RSS / 峰值，成功构建时下面还会打印 cgroup memory.peak）：
#   - plugin-vue 的 SFC descriptor 缓存在客户端 + SSR 两次构建后不释放，
#     是渲染阶段 OOM 的主因；patches/@vitejs__plugin-vue@6.0.10.patch 让它在
#     每次构建结束后清空，Node 峰值从 6.8GB+（渲染阶段 4GB 堆 OOM）降到
#     约 5.5GB；
#   - 客户端与 SSR 的两份 Vite 构建被串行化（见 plugins/build-memory.ts）；
#   - V8 堆上限 3072MB + `--expose-gc` 足够跑完（默认 6144 会更晚回收）；
#   - 默认 cgroup 上限 6400MB，实测 cgroup 峰值约 6.0GB（含构建读取的页缓存，
#     内核可回收）；预留 2GB 给桌面及其他常驻进程。
set -euo pipefail

cd "$(dirname "$0")/.."

LOCK="${XDG_RUNTIME_DIR:-/tmp}/hanphone-docs-build.lock"
exec 9>"$LOCK"

if ! flock -n 9; then
  echo "[build] 已有构建在运行，等待它结束…"
  flock 9
fi

# 默认值来自实测；调用方显式设置 NODE_OPTIONS 时尊重调用方。
: "${NODE_OPTIONS:=--expose-gc --max-old-space-size=3072 --max-semi-space-size=32}"
export NODE_OPTIONS
echo "[build] NODE_OPTIONS=$NODE_OPTIONS"

RESERVE_MB="${BUILD_MEMORY_RESERVE_MB:-2048}"
MIN_MB="${BUILD_MEMORY_MIN_MB:-5888}"
MAX_MB="${BUILD_MEMORY_MAX_MB:-6400}"
if (( MIN_MB > MAX_MB )); then
  MIN_MB="$MAX_MB"
fi

avail_mb=$(awk '/^MemAvailable:/ {print int($2 / 1024)}' /proc/meminfo 2>/dev/null || echo 0)

budget_mb=0
if [ "${CI:-}" = "true" ]; then
  echo "[build] CI 环境：跳过本机内存预算与 cgroup 包装"
else
  if (( avail_mb <= 0 )); then
    echo "[build] 读不到 /proc/meminfo 的 MemAvailable，跳过内存预算检查" >&2
  else
    budget_mb=$((avail_mb - RESERVE_MB))
    if (( budget_mb > MAX_MB )); then
      budget_mb="$MAX_MB"
    fi
    if (( budget_mb < MIN_MB )); then
      echo "[build] 内存不足，拒绝启动构建：" >&2
      echo "        当前可用 ${avail_mb}MB，至少需要 $((MIN_MB + RESERVE_MB))MB" >&2
      echo "        （构建预算 ${MIN_MB}MB + 桌面预留 ${RESERVE_MB}MB；可用 BUILD_MEMORY_* 调整）" >&2
      echo "        当前占用最高的进程：" >&2
      ps -eo pid,rss,comm --sort=-rss | head -n 8 | awk '
        NR > 1 { printf "          %-7s %7.0fMB %s\n", $1, $2 / 1024, $3 }
      ' >&2
      exit 1
    fi
    echo "[build] 可用 ${avail_mb}MB · 预留 ${RESERVE_MB}MB · 构建内存上限 ${budget_mb}MB"
  fi
fi

# 本机：用 transient scope 罩住整棵构建进程树（update 到 CI 时自动走下面普通构建）。
if [ "${CI:-}" != "true" ] && [ -z "${HANPHONE_BUILD_NO_SCOPE:-}" ] && command -v systemd-run >/dev/null 2>&1; then
  RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
  if (( budget_mb > 0 )) \
    && [ -S "${RUNTIME_DIR}/systemd/private" ] \
    && systemd-run --user --quiet --scope -p "MemoryMax=${budget_mb}M" -p MemorySwapMax=0 -- true >/dev/null 2>&1; then
    export HANPHONE_BUILD_BUDGET_MB="${budget_mb}"
    set +e
    systemd-run --user --quiet --scope \
      -p "MemoryMax=${budget_mb}M" \
      -p MemorySwapMax=0 -- \
      bash -c '
        echo 1000 > /proc/self/oom_score_adj 2>/dev/null || true
        pnpm exec vuepress build .
        status=$?
        cg=$(cut -d: -f3 /proc/self/cgroup)
        peak_file="/sys/fs/cgroup${cg}/memory.peak"
        if [ -r "$peak_file" ]; then
          peak=$(cat "$peak_file")
          printf "[build] cgroup 峰值 %.0fMB · 上限 %sMB\n" "$((peak / 1048576))" "$HANPHONE_BUILD_BUDGET_MB"
        fi
        exit "$status"
      '
    status=$?
    set -e
    if (( status != 0 )); then
      if (( status == 137 || status == 143 )); then
        echo "[build] 构建被中止（退出码 ${status}）：很可能触碰内存上限 ${budget_mb}MB 被 cgroup 杀掉（系统未受影响）。" >&2
        echo "        先释放内存重试；或用 BUILD_MEMORY_MAX_MB 调整上限。" >&2
      else
        echo "[build] 构建失败（退出码 ${status}）。" >&2
      fi
      exit "$status"
    fi
    exit 0
  fi
  echo "[build] 没有可用的 user systemd scope，退化为无 cgroup 上限的普通构建" >&2
fi

pnpm exec vuepress build .
