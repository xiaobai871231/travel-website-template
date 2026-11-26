# Travel Website Template｜離線 PWA 旅遊行程手札模板

一套可直接讓 AI Coding Agent 照著打造的**手機優先、離線優先、純靜態 PWA 旅遊行程網站模板**。  
內建 **雙區分流架構（`live/` 旅伴公開站 ＋ `archive/` 私人封存館）**、**詳細手札版／精簡視覺版雙介面**，以及選配的**多人雲端即時分帳記帳**功能。

> **AI 新手請直接先看這份手把手教學：[docs/SETUP_GUIDE.md](./docs/SETUP_GUIDE.md)**  
> 裡面一步一步教你怎麼複製模板、裝好 Vercel 工具與 MCP、以及要貼哪幾段話給你的 AI Agent 讓它全程帶你做完。

## 這個模板能做出什麼功能？

- **純靜態離線 PWA**：旅伴手機開啟網址後可「加入主畫面」，搭地鐵或沒訊號也能看行程、地址、大字卡與匯率換算（本機雙擊 `index.html` 以 `file://` 也能開）。
- **兩種視覺風格任選（也可並存切換）**：
  - **詳細手札版（`live/202X-05_Sample/`）**：雜誌手札風格，完整列出景點說明、交通轉乘理由、美食備案、穿搭與買票攻略，適合行前規劃與細讀。
  - **精簡視覺版（`live/202X-05_Sample_Lite/`）**：精簡文字、標籤化與收合抽屜，適合在路上單手快速掃一眼，頂端可直接一鍵互切並共用同一份雲端記帳本。
- **五大手機底部頁籤**：
  1. **行程**：每日時間軸、自動抓 Open-Meteo 天氣預報（離線回退季節基準）、當日打卡進度、跳到下一站、Plan A / B 備案切換、一鍵開地圖／複製地址／「給司機看」全螢幕大字卡。
  2. **須知**：航班與行李限制、去敏住宿卡、門票費用表、交通速查、伴手禮「我想買」清單、洋蔥式穿搭建議。
  3. **攻略**：入境與海關防呆、退稅步驟、買票與交通卡規則、計程車攻略、當地溝通大字卡與緊急電話。
  4. **記帳（選配雲端同步）**：支援 2–12 人動態增減改名、三種分帳模式（**平分**／**指定金額**含按比例攤稅金／**微調 +/-**）、單筆編輯刪除、離線暫存佇列、**合併台幣**最少轉帳結算與一鍵複製貼 LINE 群組。
  5. **換算**：離線雙向匯率換算（連網可一鍵更新最新匯率）、人均試算／退稅試算、本機行李清單與行前待辦 Checklist。
- **雙區隱私隔離**：
  - `live/` 只放進行中行程，根目錄 `live/index.html` 不列清單，讓不同趟旅伴互不干擾。
  - `archive/` 啟用 Vercel Authentication 僅限本人登入檢視，旅程結束把資料夾搬進來即可永久保存。

## 目錄架構

```text
travel-website-template/
├── AGENTS.md                  # AI Coding Agent 自動載入的開發與新手引導規範
├── CLAUDE.md                  # 指向 @AGENTS.md（供 Claude Code 自動讀取）
├── README.md                  # 本說明頁
├── docs/
│   ├── SETUP_GUIDE.md         # AI 新手保母級設定教學（Vercel / MCP / Plugin / 現成 Prompt）
│   └── TRIP_BLUEPRINT.md      # 網站架構、功能模組、PWA、記帳 API 與隱私驗收藍圖
├── live/                      # Vercel 專案 1：公開旅伴站（Root Directory 設 live）
│   ├── index.html             # 零外洩入口頁（不列出任何旅程）
│   ├── robots.txt             # 禁止搜尋引擎收錄
│   ├── vercel.json            # X-Robots-Tag 與 sw.js / api 快取規則
│   ├── package.json           # 記帳 API 依賴（@upstash/redis, @vercel/functions）
│   ├── api/
│   │   └── expenses.js        # 選配：多人同步記帳 Serverless Function
│   ├── 202X-05_Sample/        # 示範範例（詳細手札版，完全虛構資料）
│   └── 202X-05_Sample_Lite/   # 示範範例（精簡視覺版，與詳細版共用記帳）
└── archive/                   # Vercel 專案 2：私人封存館（Root Directory 設 archive）
    ├── index.html             # 歷年旅遊手札陳列館（支援本機 file:// 直接打開）
    ├── styles.css
    ├── trips.js               # 已封存行程清單
    ├── robots.txt
    └── vercel.json
```

## 3 步驟快速開始

> [!IMPORTANT]
> **切勿直接把你的行程推到這個模板倉庫（也不要開 Pull Request 回來）！**  
> 本倉庫是公開模板，沒有寫入權限，而且若不小心把行程發 PR 或 Fork 成公開倉庫會外洩你的旅遊內容。  
> 請務必先點右上角 **「Use this template」** 在**你自己的 GitHub 帳號下建立一個新的 `Private（私人）` 倉庫**，再只推送到你自己的倉庫（可執行 `git remote -v` 確認 `origin` 是你自己的帳號網址）。

1. 點擊本頁右上角 **「Use this template」→「Create a new repository」**，建立在你自己的 GitHub 帳號下，並將可見度設為 **Private（私人）**（非常重要，避免把自己的行程原稿公開）。
2. 把**你自己的私人倉庫** `git clone` 回電腦，用你的 AI Coding Agent（Claude Code、Cursor、Antigravity CLI、Codex 等）打開資料夾。
   - 若你已經不小心直接 `git clone` 了這個模板倉庫，請先在自己的 GitHub 建一個新的 **Private** 空倉庫，再把遠端改指向你自己的倉庫後才推送：
     ```bash
     git remote set-url origin https://github.com/<你的GitHub帳號>/<你的私人倉庫名>.git
     git remote -v   # 確認已指向你自己的帳號，而不是原模板倉庫
     ```
3. 跟著 **[docs/SETUP_GUIDE.md](./docs/SETUP_GUIDE.md)** 裝好 Vercel 工具，再把你的旅遊行程和「開箱 Prompt」貼給 AI，就能讓 AI 一步一步幫你做出網站並部署上線！

## 先在本機預覽示範頁

不需安裝任何套件即可直接預覽示範版：
- 檔案總管直接雙擊 `live/202X-05_Sample/index.html`（詳細版）或 `live/202X-05_Sample_Lite/index.html`（精簡版）。
- 或在專案根目錄啟動靜態伺服器（可同時測試頂端切換與 PWA）：
  ```bash
  npx serve live
  ```
  接著用瀏覽器開啟 `http://localhost:3000/202X-05_Sample/` 並切換為手機檢視（375px）。
