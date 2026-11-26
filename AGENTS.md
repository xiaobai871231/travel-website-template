# Travel Website

旅遊行程網站。進行中給同行旅伴用手機看；結束後由本人永久留存。

規劃或建置任何新行程網站前，必須先閱讀 `docs/TRIP_BLUEPRINT.md`。  
若使用者是剛複製本模板的新手、或詢問如何部署 Vercel／設定記帳資料庫，同時參考 `docs/SETUP_GUIDE.md` 一步一步引導操作。

## 新手協作與引導原則（給 AI Agent）

- **假設使用者可能不熟指令列、Git 或 Vercel**：每次要求使用者執行帳號登入、網頁點擊或授權動作時，用白話說明「要做什麼、點哪裡、完成後貼什麼回來」，不要一次丟出一堆術語。
- **建立第一趟正式行程時**：以 `live/202X-05_Sample/`（詳細版）與／或 `live/202X-05_Sample_Lite/`（精簡版）為程式碼樣板複製改寫，確認使用者要留哪一版（單一版本或雙版並存），並詢問是否移除 `202X-05_Sample*` 示範資料夾。
- **跨國家／幣別自動調整**：本模板示範檔使用 `JPY`／`TWD`。若使用者要去日本以外的國家（例如韓國、泰國、歐洲），請一併替換匯率 API 基準幣、換算器標籤、`live/api/expenses.js` 的 `CURRENCIES` 集合、天氣座標與時區、以及攻略教學內容。
- **主動把關隱私紅線**：使用者貼來的機票、訂房截圖或草稿常含訂位代碼、姓名、電話或私人預辦連結；寫入網頁前必須自動去敏，絕不可把敏感資料放進 `live/`。

## 雙區分流架構（Plan A）

一個**私人 GitHub repo**，對應兩個 **Vercel Hobby（免費）專案**（`archive/` 純靜態；`live/` 以純靜態行程頁為主，另有選配記帳同步 Function）。不需自建 CI/CD，git push 後由 Vercel 自動部署。

| 路徑 | Vercel 專案建議名 | Root Directory | 對象 | 內容 |
| --- | --- | --- | --- | --- |
| `live/` | `travel-website` | `live` | 旅伴，公開網址 | 只放即將出發或進行中的行程；另含選擇性記帳 API |
| `archive/` | `travel-archive` | `archive` | 本人 | 已結束行程，永久保留 |
| `docs/TRIP_BLUEPRINT.md` | — | — | 每個 AI 代理人 | 架構、功能、隱私與驗收的單一規格 |
| `docs/SETUP_GUIDE.md` | — | — | 使用者與 AI 代理人 | 新手設定 GitHub、Vercel、MCP、Plugin 與 Upstash Redis 指南 |

- `live/index.html` 永遠不得列出或暗示任何行程。旅伴只接收該趟資料夾的直連網址。
- `archive/` 以 Vercel Authentication → All Deployments 保護全站。`archive/index.html` 與 `archive/trips.js` 是個人陳列館。行程卡連結寫成 `./<slug>/index.html`，本機 `file://` 也能開。
- 每趟行程資料夾自包含整份 HTML、CSS、JS、圖示與 Service Worker。禁止把 runtime 抽到 `../shared/` 或其他行程共用。封存後的網站必須永遠能獨立開啟。

## 資料夾命名

- 進行中：`live/YYYY-MM_<Region>/`（若同時保留精簡版則為 `live/YYYY-MM_<Region>_Lite/`）。
- `live/` 同時有兩趟不同旅程進行中時，改為 `live/YYYY-MM_<Region>-<4～6 隨機碼>/`，讓不同旅伴群組無法靠網址猜到彼此的行程。
- 封存：`git mv` 到 `archive/YYYY-MM_<Region>/`（去掉隨機碼），並登記進 `archive/trips.js`。

## 硬規則

- 純靜態 PWA，離線優先。Service Worker 採 Network-First 加 Cache Fallback。每次改該趟內容或程式都要升高 `CACHE_VERSION`（並使用獨立的 `CACHE_PREFIX`，避免雙版本互相清掉對方快取）。`localStorage` 鍵名帶該趟前綴。`https://` 與本機 `file://` 都要能直接打開。
- 手機優先，目標寬度 `375px–430px`，不得出現水平捲軸。地址與座標以純文字寫在頁面上。
- 公開網址零敏感資料：訂位代碼、票號、PIN、護照號碼、信用卡號、旅客真實姓名、私人電話、私人預辦連結。頁面使用 `noindex, nofollow, noarchive`，並附 `robots.txt`。
- 開放時間、票價、休館、退稅規則與末班車一律實查當下官方資訊後再寫。禁止臆測或沿用未核對的舊數字。
- `live/api/expenses.js`（Upstash Redis：`KV_REST_API_URL` / `KV_REST_API_TOKEN`）是進行中行程可選的多人動態記帳同步 API（支援 2–12 人動態增減與改名；帳目可均分或依 `shares` 指定金額／微調分帳，並可 `update` 編輯）。各趟資料夾仍自包含，離線用本機 cache 與 outbox；`file://` 與 `archive/` 不呼叫此 API。各趟 `sw.js` 不得快取 `/api/`。
