# Phonics Tree · 92 拼寫目標互動網頁原型

這是一個純前端動態網頁（HTML + CSS + ES Modules JavaScript），**之後直接把 `web/` 資料夾上傳到任何網站空間就能在 Chrome／Safari／手機瀏覽器玩**，不需要後端或 Python 才能上網。

## 1. 本機一鍵測試

- **Windows**：直接雙擊 `start.bat`，會自動啟動本機預覽伺服器並打開 Chrome (`http://localhost:8080`)。
- **Linux / macOS**：執行 `./start.sh`（或 `bash start.sh`）。

> 為什麼本機測試需要點 `start.bat` 而不是直接點開 `index.html`？
> 因為 Chrome 安全限制會阻擋 `file://` 網址載入 ES Modules 與啟用麥克風錄音；透過 `http://localhost:8080` 開啟就能完整測試錄音回放、影片切換與所有互動。

## 2. 上傳上網給大家玩（不需要 Python）

將 `web/` 整個資料夾拖曳或部署到以下任一免費靜態主機（皆自動提供 HTTPS，麥克風錄音可直接用）：
- **Cloudflare Pages**（推薦，大流量免費，適合放大量音檔與 WebM 影片）
- **Netlify Drop**（把 `web/` 資料夾拖進網頁 10 秒上線）
- **GitHub Pages** / **Vercel**

## 3. 素材同步與 `.fsb` 批次轉 `.ogg` 教學

專案內附完整的斷點續傳同步腳本 `scripts/sync_drive_assets.py`（Windows 也可雙擊 `sync_assets.bat`）：

1. **安裝 FSB5 轉檔套件**（只需執行一次）：
   ```bash
   pip install python-fsb5
   ```
   *(若系統有安裝 `vgmstream-cli` + `ffmpeg`，腳本也會自動支援)*
2. **索引全部 92 課單字並更新網頁課表**（產出 `web/data/drive_words.json`）：
   ```bash
   python3 scripts/sync_drive_assets.py index --accent both
   ```
3. **下載並轉換 `.fsb` 成瀏覽器可播的 `.ogg`**：
   ```bash
   # 先測試前 3 課（英式）
   python3 scripts/sync_drive_assets.py sync-audio --accent uk --sessions 1-3

   # 轉換全部 92 課（英式 + 美式，支援斷點續傳）
   python3 scripts/sync_drive_assets.py sync-audio --accent both --sessions all
   ```
4. **下載全部 368 支嘴型影片（WebM）**：
   ```bash
   python3 scripts/sync_drive_assets.py download-videos
   ```

> 轉好的 `.ogg` 會放在 `web/assets/audio/{uk|us}/session_XX/`，嘴型影片放在 `web/assets/videos/`。網頁開啟時會自動偵測並優先播放真實人聲 `.ogg` 與 WebM 影片；還沒下載的課會自動用瀏覽器語音（Web Speech API）頂替，完全不會報錯！
