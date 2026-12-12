@echo off
chcp 65001 >nul
title Phonics Tree - Local Preview Server
set PORT=8080
set URL=http://localhost:%PORT%

echo ============================================
echo   Phonics Tree 本機一鍵預覽啟動器
echo   瀏覽器即將自動開啟：%URL%
echo   (關閉此視窗即可停止伺服器)
echo ============================================

cd /d "%~dp0web"

REM 延遲 1 秒後自動打開預設瀏覽器（Chrome / Edge）
start "" cmd /c "timeout /t 1 /nobreak >nul && start %URL%"

where py >nul 2>&1
if %errorlevel%==0 (
  py -m http.server %PORT%
  goto :eof
)

where python >nul 2>&1
if %errorlevel%==0 (
  python -m http.server %PORT%
  goto :eof
)

where npx >nul 2>&1
if %errorlevel%==0 (
  npx --yes serve -l %PORT% .
  goto :eof
)

echo [提示] 找不到 Python 或 Node.js，請安裝任一環境，或直接將 web/ 資料夾上傳至 Netlify Drop / Cloudflare Pages 即可在 Chrome 遊玩！
pause
