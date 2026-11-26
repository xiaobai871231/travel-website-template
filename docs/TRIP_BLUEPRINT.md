# 行程網站藍圖（TRIP_BLUEPRINT）

任何 AI 代理人在規劃或建置新行程網站之前，必須先讀完本檔。本檔是架構、功能、介面、離線、隱私與驗收的單一規格。單趟的日期、票價、地址與攻略只寫在該趟的 `itinerary.md` 與 `website-spec.md`（若需留存規劃文件）以及該趟的資料檔裡。

品質基準是本模板內的兩套示範樣板：
- **詳細手札版**：`live/202X-05_Sample/`（完整文字說明、交通與計程車理由、美食與攻略卡片）
- **精簡視覺版**：`live/202X-05_Sample_Lite/`（同美學色系、視覺標籤化與收合抽屜、單手快速掃讀）

新行程直接整份複製對應的示範資料夾（或最近一趟已上線的行程資料夾），再替換目的地內容、`localStorage` 前綴、主題色、`trip` ID 與 `CACHE_VERSION`。不要另起前端框架、建置流程或共用 runtime。

## 1. 專案結構與旅程生命週期

倉庫是一個**私人 GitHub repo**，對應兩個 **Vercel Hobby（免費）專案**。沒有額外 CI/CD，git push 後自動部署。`archive/` 維持純靜態；`live/` 以各趟純靜態頁為主，另有一支選擇性的記帳同步 Function。

| 路徑 | Vercel 專案建議名 | Root Directory | 用途 |
| --- | --- | --- | --- |
| `live/` | `travel-website` | `live` | 旅伴公開站。只放即將出發或進行中的行程，另含選擇性記帳 API |
| `archive/` | `travel-archive` | `archive` | 本人的旅行陳列館。設定 Vercel Authentication → All Deployments |
| `docs/TRIP_BLUEPRINT.md` | — | — | 本規格 |
| `docs/SETUP_GUIDE.md` | — | — | 新手安裝工具、部署 Vercel 與開通記帳教學 |

生命週期：

1. 新建在 `live/YYYY-MM_<Region>/`（若同時做精簡版則為 `live/YYYY-MM_<Region>_Lite/`）。`live/` 同時有兩趟以上不同旅程時，資料夾改為 `live/YYYY-MM_<Region>-<4～6 隨機碼>/`，避免不同旅伴群組互猜網址。
2. 進行中每次改內容或程式，升高該趟 `sw.js` 的 `CACHE_VERSION`，讓已安裝到主畫面的手機收到更新提示。
3. 旅程結束後：若有使用雲端記帳，先留存結算結果，再將該趟 `git mv` 到 `archive/YYYY-MM_<Region>/`（去掉隨機碼；若曾並存詳細版與精簡版，可只留喜歡的一版並移除頂端切換鈕）。
4. 在 `archive/trips.js` 登記這趟。陳列館卡片的連結必須是相對路徑 `./<slug>/index.html`，本機用 `file://` 打開 `archive/index.html` 時才能進得去。
5. 封存後不再改該趟的資料結構去依賴別的資料夾。

`live/index.html` 永遠不得列出或暗示任何行程名稱、日期或連結。旅伴只拿該趟直連網址。`live/` 與 `archive/` 各自的根目錄放該 Vercel 專案的 `vercel.json` 與站台 `robots.txt`。

`archive/trips.js` 用傳統 script 掛上全域陣列 `window.ARCHIVED_TRIPS`，欄位格式與 `archive/index.html` 對齊（`slug` 為必填，其餘為顯示與年份篩選欄位）：

```js
window.ARCHIVED_TRIPS = [
  {
    slug: '202X-05_Sample',
    title: '海港城 2 日輕旅行',
    dateRange: '202X/05/01 – 05/02',
    year: 2026,
    days: '2 天 1 夜',
    region: '舊城港區・新港灣區',
    summary: '一句話說明這趟亮點',
    accent: '#9E222A'
  }
];
```

## 2. 純靜態自包含架構

每一趟資料夾自己擁有全部 runtime。禁止 `../shared/` 或跨行程共用的 JS、CSS、Service Worker、圖示。

標準檔案：

| 檔案 | 職責 |
| --- | --- |
| `index.html` | 殼層。底部 5 分頁、更新條、給司機／字卡的全螢幕層。內容由 `app.js` 渲染 |
| `styles.css` | 該趟主題。手機優先，含淺色與深色模式 |
| `app.js` | 渲染、互動、`localStorage`、天氣、匯率與多人記帳 UI |
| `sw.js` | 該趟 Service Worker（含獨立 `CACHE_PREFIX` 與 `CACHE_VERSION`） |
| `manifest.json` | `start_url` 與 `scope` 都是 `./`，`display: standalone` |
| `icon.svg` / `icon-192.png` / `icon-512.png` | 主畫面圖示。PNG 的 `purpose` 用 `any maskable` |
| `robots.txt` | `User-agent: *` 加 `Disallow: /` |
| `data.js` | `window.TRIP_DATA`：天數、站點、備案、美食備案、航班、住宿、票價、交通、行前待辦 |
| 主題資料模組 | 依目的地增減：`souvenirs-data.js`、`outfit-data.js`、`phrases-data.js`、`guides-extra-data.js` |
| `itinerary.md` / `website-spec.md`（選配） | 給人讀的行程定稿與該趟特例紀錄 |

`index.html` 只用相對路徑的傳統 script，順序是資料模組在前、`app.js` 在最後：

```html
<script src="./data.js"></script>
<script src="./souvenirs-data.js"></script>
<script src="./outfit-data.js"></script>
<script src="./phrases-data.js"></script>
<script src="./guides-extra-data.js"></script>
<script src="./app.js"></script>
```

這樣 `file://` 直接打開不會因 ES module CORS 失敗，也不需要打包建置。用不到的主題模組不要留空殼，從 HTML 與 `sw.js` 的 `CORE_ASSETS` 一起移除。

`app.js` 以 IIFE 包住，從 `window.TRIP_DATA` 等全域物件讀資料。所有寫進瀏覽器的狀態都用 `localStorage`，鍵名一律 `<tripPrefix>_*`（例如 `sample_`、`kr27_`）。打卡、想買、行李勾選、待辦、匯率、天氣與深色模式只存在該旅伴自己的瀏覽器，行程之間互不覆蓋。`localStorage` 讀寫都要 try/catch，私密瀏覽或配額失敗時頁面仍可看。

若同一趟同時提供詳細版與精簡版：
- 頂端右上角可放雙向切換鈕（`#btn-edition-switch`），透過相對路徑 `../<sibling>/index.html#tab=...&day=...` 保留當前頁籤與天數。
- 兩版共用深淺色、匯率與記帳相關的 `localStorage` 鍵（`theme`、`rate`、`rateUpdated`、`expenseMe`、`ledgerCache`、`ledgerQueue`）與同一個雲端 `trip` ID，切換版本時不遺失記帳與身分設定；個人打卡與清單可各自前綴隔離。
- 兩版 `sw.js` 必須各自設定不同的 `CACHE_PREFIX`，避免其中一版啟動時刪掉另一版的離線快取。

## 3. 標準功能模組

底部固定 5 分頁：`行程`、`須知`、`攻略`、`記帳`、`換算`（若該趟完全不需要多人記帳，可移除 `記帳` 分頁改回 4 分頁）。子分頁用橫向可捲列。

### 行程

- 多日切換列，加上左右滑動換日。滑動起點落在子分頁或全螢幕字卡時不換日。開啟頁面時若今天落在行程日期內，預設顯示今天。
- 有未定案或晴雨備案活動時做 Plan A／Plan B 切換，選擇寫入 `localStorage`。站點用 `plan` 欄位標記屬於哪一案，日期物件可用 `hasPlanToggle: true` 與 `planLabels: { A: '...', B: '...' }` 自訂按鈕文案。
- 當日天氣條：狀況、最高／最低溫、降雨機率、日落、穿搭一句話。有網路時向 Open-Meteo（免金鑰）取目的地座標的每日預報（記得依目的地調整 `timezone` 參數），寫入 `localStorage` 並顯示更新時間。離線或請求失敗時用上次快取；還沒有快取就用該日寫死的季節氣候基準。外部 API 失敗不得讓整頁空白。Service Worker 不攔截跨網域請求。
- 當日打卡進度條，以及「跳到下一站」。下一張未打卡卡片捲入畫面；系統若要求減少動態，就改為立即跳轉。
- 景點卡必備：實查過的開放時間、最終入場、票價；純文字當地地址、郵遞區號、座標；一鍵地圖（座標或地標查詢）；一鍵複製地址；全螢幕「給司機看」純文字大字卡。大字卡只顯示文字，不做語音朗讀。
- 交通以大眾運輸為主，寫出線名、起訖站、站數與時間。改搭計程車的路段必須同時寫原因與同行人數分攤後的車資。
- 容易客滿的用餐時段附美食備案抽屜：每家都有當日營業、預算、預約建議、文字地址、地圖、複製與給司機看。

### 須知

- 去回程航班與行李限制（件數、重量、航廈、行動電源與液體）。頁面上不放訂位代碼與機票號碼。
- 去敏住宿卡：文字地址、座標、地圖、複製、給司機看、入住退房與實戰規則。私人預辦連結、房東私人電話、旅客姓名不進頁面。
- 全趟門票與交通速查表。票價與末班車以實查為準，並標出哪些只收現金、哪些可刷交通卡。
- 必買伴手禮（可收藏進本機「我想買」清單）與氣溫分級洋蔥式穿搭指南。

### 攻略

依目的地實查並裁切保留用得到的項目：

- 入境、簽證、海關防呆（先寫該國籍要不要簽證或電子入境，再寫官方步驟；付費代辦與未實施制度標為詐騙警示）。
- 退稅流程與機場辦理順序（純 HTML 步驟卡，不靠外連圖片）。
- 交通卡 vs 特急／對號座／景點窗口購票教學。
- 當地計程車怎麼攔、車門與付款規則、多人行李解法。
- 當地溝通短句純文字大字卡，加上緊急電話 `tel:`（頁面設 `format-detection: telephone=no`，僅明確的緊急電話做成連結）。

### 記帳

- 支援 2–12 位同行成員動態新增、改名、移除（已有帳目引用到的成員會鎖定刪除）。
- 支援三種分帳模式：**平分**（可勾選參與成員，單人選取即代墊）、**指定金額**（逐人輸入各吃各的，提供「填剩餘」與「按比例攤差額」分攤稅金或服務費）、**微調 +/-**（有人多點或少吃時加減差額，其餘自動平分）。
- 支援單筆帳目**編輯**與**刪除**、內建收合式「怎麼用」小教學。
- 結算區顯示每人「墊／花／淨」金額、**分幣別 vs 合併台幣**切換、最少次數轉帳建議，以及「複製結算」貼 LINE 群組。

### 換算

- 雙向匯率換算離線可用。內建預設匯率；連網時向免金鑰的 `https://open.er-api.com/v6/latest/<基準幣>` 更新（寫入前檢查合理區間），使用者亦可自訂刷卡匯率。
- 快捷金額、同行人數均分 `÷N`、未稅／含稅或退稅試算。金額與時刻使用 `tabular-nums`。
- 個人行李清單與行前待辦 Checklist，勾選只存在本機並顯示進度、提供重設，且畫面上標明不會同步給旅伴。

## 4. UI／UX 與無障礙

- 手機優先。在 `375px–430px`（含 360px 小螢幕）不得出現水平溢位。`body` 設 `overflow-x: hidden`，卡片與按鈕列本身也要排得下。
- 一趟定一組呼應目的地與季節的主題色。日間對比要夠；深色模式用 `html[data-color-mode="dark"]`。
- `<head>` 裡、樣式表之前放一段同步 script，讀取 `<tripPrefix>_theme_mode` 並設定 `documentElement.dataset.colorMode`，避免深色模式白屏閃爍。
- 樣式表保留 `[hidden] { display: none !important; }`。顯示／隱藏走 `hidden` 屬性。
- 橫向子分頁可捲、隱藏捲軸。切換後將作用中子分頁捲到置中（`scrollIntoView({ inline: 'center', block: 'nearest' })`）。
- 全螢幕 Show-Card 是 `role="dialog"` `aria-modal="true"` 的純文字層，含關閉鈕、點背景關閉、Escape 關閉，不做 `speechSynthesis`。
- 底部導覽標出 `aria-current="page"`；打卡進度列用 `progressbar` 語意；網路狀態用 `aria-live`。

## 5. PWA、離線、快取更新與多人記帳 API

全站資源使用相對路徑 `./`。`manifest.json` 的 `start_url` 與 `scope` 為 `./`，註冊時也帶 `scope: './'`：

```js
navigator.serviceWorker.register('./sw.js', { scope: './' });
```

`sw.js` 行為：

- `CACHE_PREFIX` 與 `CACHE_VERSION` 用該趟識別（如 `sample-trip-v` / `sample-trip-v1`）。每次改內容或程式就將版本號 +1。
- `CORE_ASSETS` 列出這趟所有 HTML、CSS、JS、manifest 與圖示，安裝時 `cache.addAll`。
- `activate` 只刪掉「同一個 `CACHE_PREFIX` 且非目前版本」的舊 cache，再 `clients.claim()`（避免刪除其他行程或另一版本的離線快取）。
- 收到 `{ type: 'SKIP_WAITING' }` 時 `skipWaiting()`。
- 同源 GET 用 Network-First：成功且 200 就更新 cache；離線或失敗則回 cache（導覽請求回 `./index.html`）。
- 跨網域請求（天氣、匯率）不攔截；路徑以 `/api/` 開頭時直接 `return`，嚴禁寫入 Cache Storage。
- 頁面監聽 `updatefound`，裝好新版本時顯示「行程已更新」橫幅，按按鈕觸發 `SKIP_WAITING` 並重載。

`file://` 沒有 Service Worker，註冊失敗要靜默吞掉，靜態頁與 `localStorage` 仍須完整可用。

### 多人動態記帳同步 API（選配）

`live/api/expenses.js` 是進行中行程可選的多人代墊分帳 API，只放在 `live/`（Vercel 專案），資料存在 Upstash Redis（`KV_REST_API_URL`、`KV_REST_API_TOKEN`）。不進各趟資料夾，也不進 `archive/`。同一趟的詳細版與精簡版共用同一個 `trip` ID。

- 端點：`GET`／`POST /api/expenses?trip=<id>`，回傳 `Cache-Control: no-store`。`trip` 須符合 `/^[A-Za-z0-9_-]{3,48}$/`。
- Redis 鍵：`travel:ledger:<trip>:members`（預設 3 位「旅伴 1」～「旅伴 3」，原始碼絕不寫真人姓名）與 `travel:ledger:<trip>:items`。
- 幣別白名單預設在 `live/api/expenses.js` 的 `CURRENCIES = new Set(['JPY', 'TWD'])`；若前往韓國、泰國或歐洲，請一併新增對應 ISO 幣別代碼（如 `'KRW'`、`'THB'`、`'EUR'`）。
- 單筆帳目結構：

```json
{
  "id": "exp_...",
  "title": "港區晚餐",
  "payerId": "m1",
  "amount": 5000,
  "currency": "JPY",
  "splitMode": "equal | exact | adjust",
  "shares": { "m1": 2400, "m2": 1200, "m3": 1400 },
  "createdAt": "2026-05-01T12:30:00.000Z"
}
```

- 驗證規則：`payerId` 與 `shares` 的每個成員都必須存在於目前成員名單；`shares` 只保留正數並四捨五入到小數 2 位，總和與 `amount` 誤差不得超過 0.02（否則 `400 shares_mismatch`）。
- POST 動作：`add`（依 `id` 冪等，每趟最多 500 筆）、`update`（保留原 `createdAt`，找不到回 `404 item_not_found`）、`delete`、`save_members`（2–12 人，禁止移除仍被任一帳目 `payerId` 或 `shares` 引用的成員，否則回 `400 member_in_use`）。
- 各趟前端離線時將快取存在 `<prefix>_ledger_cache_v1`、待同步佇列存在 `<prefix>_ledger_queue_v1`，恢復網路後依 FIFO 送出。`file://` 與 `archive/` 不呼叫此 API，退回純本機記帳。

> 備註：Upstash 免費方案若連續 30 天完全無讀寫會自動封存資料庫（封存前會留備份，可至 Upstash Console 還原）。旅程結束移入 `archive/` 前，建議先結清帳目並複製留存結算結果。

Vercel 專案根（`live/vercel.json` 與 `archive/vercel.json`）已設定讓 `sw.js` 與 `/api/` 不被快取，並加上 `X-Robots-Tag`。

## 6. 隱私紅線與上線前驗收

公開頁（含 `live/` 底下每一趟）禁止出現：

- 訂位代碼、PNR、機票號碼、訂房確認碼、票券 PIN、會員編號
- 護照號碼、身分證字號、信用卡號
- 旅客真實姓名、私人手機、房東私人電話
- 含個人權杖的預辦入住或訂單連結

可以保留公開場館電話、航空公司公開航班號、緊急電話，以及「請查看各自訂房確認信」這類指示。去敏後的地址與座標應留在頁上方便導航與給司機看。

`noindex` 三層一起上：

1. 每一個 HTML：`<meta name="robots" content="noindex, nofollow, noarchive">`
2. 行程資料夾與 Vercel 根目錄的 `robots.txt`：`Disallow: /`
3. `vercel.json` 的 HTTP header `X-Robots-Tag`

上線前在該趟資料夾執行所有 JS 語法檢查：

```bash
for f in *.js; do node --check "$f"; done
```

接著執行隱私掃描（命中關鍵字須人工逐筆確認沒有真實代碼或個資）：

```bash
rg -n -i "訂位代碼|確認碼|PNR|護照號碼|信用卡號|PIN" .
```

最後確認四件事：

- 視窗寬度 `375px` 走完所有分頁與子分頁，無水平捲軸、深淺色皆清晰可讀、地址是純文字。
- 若使用雙版本，點擊頂端切換鈕能保持分頁與天數，且記帳本共用。
- 桌面瀏覽器第一次載入後勾選 Offline，重新整理仍看得到行程、記帳快取、換算與清單；升高 `CACHE_VERSION` 重新部署後會出現更新條。
- 本機檔案總管直接以 `file://` 打開 `index.html`，所有分頁與資料模組正常顯示。
