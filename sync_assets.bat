@echo off
chcp 65001 >nul
title Phonics Tree - Google Drive 素材同步與 FSB 轉檔工具
cd /d "%~dp0"

echo ==================================================
echo   Phonics Tree 素材同步與 FSB5 -^> OGG 批次轉檔
echo ==================================================
echo.
echo [1] 只轉換前 3 課英式音檔 (快速測試)
echo [2] 轉換全部 92 課英式 + 美式音檔
echo [3] 下載全部 368 支 WebM 嘴型影片
echo [4] 重新索引全部 92 課單字 (英+美)
echo.
set /p CHOICE=請輸入選項 (1-4): 

if "%CHOICE%"=="1" (
  python scripts\sync_drive_assets.py sync-audio --accent uk --sessions 1-3
) else if "%CHOICE%"=="2" (
  python scripts\sync_drive_assets.py sync-audio --accent both --sessions all
) else if "%CHOICE%"=="3" (
  python scripts\sync_drive_assets.py download-videos
) else if "%CHOICE%"=="4" (
  python scripts\sync_drive_assets.py index --accent both
) else (
  echo 無效選項
)

echo.
pause
