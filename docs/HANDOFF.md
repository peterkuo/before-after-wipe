# before-after-wipe 專案交接

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**（嚴守新 App 首發 GH 單線解耦規範，未執行 `gh repo create`、未推送遠端、未修改 `webApps` 公開清單）

## 目標與使用情境
- Top 100 投票榜 #078：**修圖前後滑動對比圖 Before/After Studio**（對標 BeforeAfter / InShot / PhotoGrid）。
- 80/20 純淨核心：解決競品匯出對比影片要付費與強制加浮水印的痛點；提供開箱即用範例、上傳兩張圖片互動滑桿對比，並在本機免費無水印匯出 GIF 動畫、MP4/WebM 影片與靜態 PNG。
- 類別：**(C) 可泛化全球工具**（不標記 `data-region`）。

## 使用者已確認的偏好、專案例外及原因
- 使用者於當次明確授權一次完成實作、自動化測試驗收、本機 Git 首次提交、填妥 18 語目錄名稱與交接文件、登記 Local `catalog.mjs` 並釋放鎖，嚴禁本對話建倉推送 GH。
- 試作首版標記 **`v001 · Beta`**（`version.js` 維持嚴格格式 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta`）。
- 嚴防 iOS Safari 記憶體與相容性坑：零後端、零外部 CDN、無 40MB+ AI 模型、無需 COOP/COEP 的 FFmpeg.wasm；改採原生 `MediaRecorder`（優先 MP4、備援 WebM）與純手寫零依賴 `gif-encoder.js`（GIF89a）。

## 檔案分工、資料保存、版本與快取機制
- `index.html`：語意化雙欄工作台（暗室中性微暖炭灰配色）＋「？」說明對話框。
- `style.css`：RWD 樣式（桌面 1280×800、手機 390×844、橫向 844×390）、頂端安全區留白、`tabular-nums` 等寬讀數、無外部字型/圖片 `url(`。
- `gif-encoder.js`：純手寫零依賴 GIF89a 動畫編碼器（Median-Cut 256 色、4×4 Bayer Dithering、15-bit LUT、LZW、NETSCAPE2.0 循環）。
- `samples.js`：純 Canvas 程序化真實光影範例（`sunset` / `mist` / `arch`）。
- `app.js`：狀態管理、互動拖曳（Pointer Events + 鍵盤無障礙）、自動掃描動畫、上傳/拖放/貼上與安全縮放、三大匯出引擎、Web Share API、語系切換。
- `locales.js`：完整 18 語系系統與產品 UI 文案（含 RTL 支援）。
- `site.js`、`sw.js`、`download.js`、`versions.js`、`version.js`：沿用 `webapp-kit` 範本；`canApplyUpdate()` 適配為 `!isBusy && !hasCustomImages`；`sw.js` 快取涵蓋 `gif-encoder.js` 與 `samples.js`。
- 本機儲存鍵：`before-after-wipe.language`（語系偏好）、`before-after-wipe.prefs`（視圖/比例/填滿/標籤/掃描設定）。圖片不持久化也不上傳。

## 單檔離線版產生與驗收、授權和素材來源
- `offline.html` 由 `node tools/prepare-preview.mjs`（呼叫 `tools/offline.mjs`）產生，內嵌 `style.css`、`version.js`、`locales.js`、`gif-encoder.js`、`samples.js`、`app.js`、`LICENSE` 及白名單 `#feedback` 連結；零外部 CDN、零統計。
- 圖示 `icons/app-{180,192,512}.png` 由 `tools/icons.mjs` 原創繪製，範例圖由 `samples.js` 程序化生成，無外部第三方素材。MIT License，`© 2026 TaiOne`。

## 本次更新的通用偏好與範本同步狀態
- 查核日期：2026-12-26（已讀 `webApp/AGENTS.md`、`webapp-kit/AGENTS.md`、`START.md`、`publishing.md`、`design`/`languages`/`legal` 與 `docs/TASTE.md`）。
- 基於最新 `webapp-kit/template` 建立，保留 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md` 規則快照。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **Local `webApps.html`**：待本機提交後立即執行 `node tools/catalog.mjs --add before-after-wipe "修圖前後對比圖"` 與 `--refresh` 登記。
- **GitHub 公開 `webApps` 目錄**：**待 GH 發布員單線建倉、啟用 Pages 並投遞 `directory-queue`**。
- `tools/directory-names.json`：已填妥全 18 語系簡短道地名稱並通過 `validateDirectoryNames`。

## 本機預覽、測試、建置及發布指令
```powershell
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/preview.mjs --lan
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 預期儲存庫：`<owner>/before-after-wipe`（公開，分支 `main`，Pages 來源 `main` 根目錄，**尚未建倉**）。
- 預期正式網址：`https://peterkuo.github.io/before-after-wipe/`
- 預期英文 About：`Before/After Studio — compare two photos with an interactive wipe slider and export watermark-free GIF, video, or PNG locally.`

## 如何查核線上版本與本機待發布內容
- 本機為首次提交 `v001 · Beta`（無遠端 `origin`）。待 GH 發布員單線建倉推送並啟用 Pages 後，比對 `git ls-remote origin refs/heads/main`、Pages 部署、`version.js`、`offline.html` 及 `webApps` 公開清單。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`site.js` 已配置 `https://taione.goatcounter.com/count`，僅在正式站 `https://peterkuo.github.io/before-after-wipe/`（及 `index.html`）頂層可見時發送一次固定路徑統計；本機與離線單檔絕不發送。
- Google Search Console：待首次發布後另案處理。

## 已測項目與結果、實機待測項目
- `node tools/prepare-preview.mjs`：`Preview v001` 成功產生同步 `offline.html`。
- `node --test tools/verify.mjs`：**19/19 PASS**（含 18 語系完整度、離線單檔一致性與 LICENSE、SW 快取、安全區、18 語 `directory-names.json`、GoatCounter 隱私隔離、歷史封存相容性、無孤兒控件、`preview.mjs` 放行清單）。
- `webapp-kit/tools/stability-lint.mjs before-after-wipe`：**PASS（0 error(s), 0 warn(s)）**。
- `webapp-kit/tools/stability-smoke.mjs before-after-wipe`：**PASS（5/5 gates）**。
- 無頭 Edge E2E 與視覺截圖抽查（測完已刪除暫存腳本）：
  - 靜態：52 個 DOM `id` 零重複、零寫死根路徑、`gif-encoder.js` 實測產出合規 `GIF89a`（含 `NETSCAPE2.0` 與 `0x3B` 結尾）。
  - 桌面 `1280×800`（`zh-TW`）：`overflow <= 0`、`blocked: []`、頁首顯示 `v001 · Beta`、`by TaiOne`、全單屏操作與匯出鈕（`匯出 GIF` / `匯出影片 (MP4)` / `儲存 PNG`）完整可見。
  - 手機 `390×844` 與橫向 `844×390`：`overflow <= 0`、`blocked: []`。
  - 極端語系 `de`（最長字）與 `ar`（RTL `dir="rtl"`）於 `390×844`：`overflow: 0`、`blocked: []`。
  - `offline.html` 以 `file://` 直接開啟：正常渲染畫布 `960×600`、切換範例成功、無更新鈕、含白名單 `#feedback` 連結。
  - 控制台錯誤：**0 `console.error` / 0 `pageerror`**。
- **實機待測項目（上線後 / Beta 轉正前）**：iPhone Safari 實機 `MediaRecorder` MP4 匯出與記憶體壓力測試、iPad / Android Chrome 加入主畫面預填名稱與離線啟動、Persona QA 5 角色黑盒驗貨。

## 已知限制與下一步
- **下一步**：由常駐窗口「**GH 發布員**」單線排隊執行 `gh repo create before-after-wipe --public`、推送 `main`、啟用 GitHub Pages（`main` `/`）、驗收正式站、投遞 `directory-queue` 並刷新 Local 清單。
- 舊版不支援 `MediaRecorder` 的瀏覽器將自動停用影片按鈕並引導改用 GIF 或 PNG；若桌面 Chrome 只支援 `video/webm`，按鈕將誠實標註 `(WebM)`。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T13:53:29.693Z
- **GitHub 儲存庫**：https://github.com/peterkuo/before-after-wipe（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/before-after-wipe/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs before-after-wipe --sync --queue` 投遞至 `webApps` 待合批收錄。
