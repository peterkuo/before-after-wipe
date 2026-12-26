# before-after-wipe 專案規則

此為獨立的 GitHub Pages Web App。先讀全域指示指定的共用庫，或相鄰的 ../webapp-kit/AGENTS.md 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 每次施工先依共用開工流程檢查規範更新。已登記時從共用庫執行 `node tools/audit.mjs changes before-after-wipe`，核對收件匣和適用範圍。無可靠基準時重讀完整原文。再按固定順序查本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（**必先完整讀完第一層「願景／憲法／真人原話」與第二層「給人看的技術真相」，絕不擅改真人原話與憲法**）、`docs/RIGHTS.md` 和 Git 工作區；預設嚴格隔離不讀其他專案。保留既有修改。討論定案、出現隱性技術取捨、解坑或換題時依共用庫 `docs/KNOWLEDGE.md` 自動記錄重點並定期壓縮；使用者說「`收尾`」時依共用庫標準收尾 SOP 一次完成交接、知識更新、未提交盤點、釋鎖與共通規範建議。
- 只有本產品負責窗口可依授權改本產品。跨案問題回報，不代改其他 App。
- 版號用小寫 `v` 加至少三位十進位整數，不足補零。`version.js` 嚴格保持 `const RELEASE = 'v001';`，試作期在頁首顯示 `v001 · Beta`。
- 交付內容修改後先核對 `origin/main`（已建立遠端後），第一次預覽前執行 `node tools/prepare-preview.mjs` 編下一版並建置單檔，再跑 `node --test tools/verify.mjs`。用 `node tools/preview.mjs` 預覽。
- 公開收錄的工具發布前確認 `tools/directory-names.json` 18 語系名稱完整、README 含已核對的公開目錄與正式站連結。
- 從瀏覽器及公開清單開啟工具自動查版，從主畫面或獨立安裝圖示啟動則只在問號按「檢查更新並安裝」才更新。快取隔離，失敗保留原版，有自訂圖片或匯出中不中斷重載，下載 HTML 固定版本。

## 本專案特有需求

- **100% 純前端、零上傳、零浮水印**：所有圖片解碼、滑動合成、GIF89a 編碼、MediaRecorder 影片錄製與 PNG 輸出皆在瀏覽器本機完成，絕不依賴後端伺服器、外部 CDN、40MB+ AI 模型或需要 COOP/COEP 標頭的 FFmpeg.wasm。
- **防 iOS Safari 記憶體與像素上限**：上傳圖片自動等比縮放快取（預覽上限長邊 1600px、影片 ≤ 960px 偶數尺寸、GIF ≤ 640px），解碼完成立即 `URL.revokeObjectURL`。
- **純手寫 GIF89a 編碼器**：位於 `gif-encoder.js`（Median-Cut 256 色量化、4×4 Bayer Ordered Dithering、15-bit LUT、LZW 變長壓縮、NETSCAPE2.0 無限循環），確保 `offline.html` 與不支援影片錄製的環境都能 100% 離線匯出動畫。
- **開箱即用攝影範例**：`samples.js` 使用純 Canvas 程序化合成 3 組無版權光影範例（日落 Sunset、晨霧 Mist、建築 Arch），零外部圖檔、零授權風險。
- **地區分類**：屬 **(C) 可泛化全球工具**，不標記 `data-region` 硬地區代碼。
