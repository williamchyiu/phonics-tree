#!/usr/bin/env bash
set -e
PORT=8080
URL="http://localhost:${PORT}"
DIR="$(cd "$(dirname "$0")/web" && pwd)"

echo "============================================"
echo "  🌳 Phonics Tree 本機一鍵啟動器 (Linux)"
echo "  瀏覽器開啟：${URL}"
echo "  (關閉此終端機視窗或按 Ctrl+C 即可停止)"
echo "============================================"

open_browser() {
  if command -v google-chrome >/dev/null 2>&1; then
    google-chrome "$URL" >/dev/null 2>&1 &
  elif command -v chromium >/dev/null 2>&1; then
    chromium "$URL" >/dev/null 2>&1 &
  elif command -v chromium-browser >/dev/null 2>&1; then
    chromium-browser "$URL" >/dev/null 2>&1 &
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1 &
  fi
}

# 如果 8080 已經在跑，直接開瀏覽器即可
if python3 -c "import socket; s=socket.socket(); exit(0 if s.connect_ex(('127.0.0.1', $PORT))==0 else 1)" 2>/dev/null; then
  echo "伺服器已在背景執行中，正在開啟瀏覽器..."
  open_browser
  sleep 2
  exit 0
fi

cd "$DIR"
(sleep 1 && open_browser) &

if command -v python3 >/dev/null 2>&1; then
  python3 -m http.server "$PORT" --bind 127.0.0.1
elif command -v npx >/dev/null 2>&1; then
  npx --yes serve -l "$PORT" .
else
  echo "找不到 python3 或 npx，請安裝任一環境。"
  read -p "按 Enter 結束..."
  exit 1
fi
