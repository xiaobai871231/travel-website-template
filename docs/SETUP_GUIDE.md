# AI 新手保母級教學：從複製模板到上線（含 Vercel＋MCP＋雲端記帳）

這份指南是寫給 **第一次用 AI Coding Agent 做旅遊網站** 的朋友。你不需要會寫程式，只要照著下面 5 個大步驟做，再把「現成指令（Prompt）」複製貼給你的 AI（Claude Code、Cursor、Antigravity CLI、Codex 等），就能做出一套跟這個模板一樣的離線手機旅遊網站！

---

## 一、事前準備（全程免費方案即可）

請先確認你已經有下面這些帳號與基本工具：

1. **GitHub 帳號**（免費）：用來存放你的私人行程程式碼。前往 <https://github.com> 註冊。
2. **Vercel 帳號**（免費 Hobby 方案）：用來把網站放到網路上，讓旅伴用手機點網址就能開。前往 <https://vercel.com> 點 **Sign Up → Continue with GitHub** 直接用 GitHub 登入最方便。
3. **電腦基本環境**：
   - **Git**：下載安裝 <https://git-scm.com>
   - **Node.js（LTS 版）**：下載安裝 <https://nodejs.org>（安裝完就有 `node` 與 `npm` 指令）
   - **任一款 AI Coding Agent**：例如 Claude Code、Cursor、Antigravity CLI 或 Codex CLI。

> 不確定電腦有沒有裝好？打開終端機（Mac 開「終端機 Terminal」、Windows 開「PowerShell」）輸入：
> ```bash
> git --version && node -v && npm -v
> ```
> 只要都有顯示版本號就代表裝好了！

---

## 二、先從模板開出「你自己的私人倉庫」（非常重要！）

1. 在這個模板的 GitHub 頁面右上角，點綠色按鈕 **「Use this template」→「Create a new repository」**。
2. **Repository name**：取個自己看得懂的名字，例如 `my-travel-website`。
3. **可見度（Visibility）務必選擇 `Private`（私人）**！
   - 為什麼？公開網站雖然會做去敏處理，但你的行程草稿、封存的舊旅程放在私人倉庫才安全，不會被外人搜到。
4. 建立好後，把**你自己的私人倉庫**複製（clone）回電腦（**不要**直接 clone 原公開模板倉庫，也**不要**推到原模板倉庫或開 PR 回去）：
   ```bash
   git clone https://github.com/<你的GitHub帳號>/my-travel-website.git
   cd my-travel-website
   git remote -v   # 確認 origin 是你自己的 GitHub 帳號
   ```
   - 如果已經不小心直接 clone 了原模板倉庫，請先在自己的 GitHub 開一個新的 **Private** 空倉庫，執行下面指令改指到你自己的倉庫：
     ```bash
     git remote set-url origin https://github.com/<你的GitHub帳號>/my-travel-website.git
     ```
5. 用你的 AI Coding Agent 打開這個資料夾。

---

## 三、幫你的 AI 裝上「Vercel 工具、MCP 與外掛」（讓 AI 幫你搞定部署！）

很多新手卡關在「Vercel 網頁設定好多、不知道要點哪裡」。只要裝好下面三個免費官方工具，你的 AI 就能**直接幫你建立 Vercel 專案、檢查部署錯誤、設定環境變數與除錯**：

### 1. 安裝 GitHub CLI 與 Vercel CLI（終端機遙控器）

在終端機執行：

```bash
# 安裝 Vercel CLI 並登入（會跳瀏覽器讓你按確認）
npm i -g vercel
vercel login
```

（選配）如果你想讓 AI 也能直接幫你管理 GitHub Repo，可順便安裝 GitHub CLI（<https://cli.github.com>）並登入：

```bash
gh auth login
```

### 2. 安裝 Vercel 官方 MCP（讓 AI 直接連線查 Vercel 狀態與最新文件）

> **什麼是 MCP？** 白話來說就是「幫 AI 接上工具插頭」。裝上 Vercel 官方 MCP（`https://mcp.vercel.com`）後，AI 就能直接看到你的 Vercel 專案列表、部署紀錄與錯誤訊息，遇到部署失敗不用你截圖，AI 自己查就能修！

**最簡單一鍵安裝法（推薦）**：

在終端機執行以下指令，用上下鍵勾選你正在用的 AI 工具（Claude Code / Cursor / Codex 等），系統就會自動幫你接好 `https://mcp.vercel.com`：

```bash
vercel mcp
```

如果你想手動設定特定工具，也可以直接照下面做：

- **Claude Code**：
  ```bash
  claude mcp add --transport http vercel https://mcp.vercel.com
  ```
  接著進到 `claude` 輸入 `/mcp` → 選 `vercel` → 點 **Authenticate** 完成瀏覽器授權。
- **Cursor**：
  打開 **Settings → Cursor Settings → Features → MCP → + Add MCP tool**，Server URL 填入 `https://mcp.vercel.com`，依提示完成 OAuth 登入即可。
- **Antigravity / Codex / 其他支援遠端 HTTP MCP 的工具**：
  直接跑上面的 `vercel mcp` 自動設定，或在 MCP 設定裡新增遠端 HTTP 伺服器 `https://mcp.vercel.com`。

### 3. 安裝 Vercel 官方 Plugin（給 AI 一本最新的 Vercel 實戰攻略）

> **什麼是 Plugin？** 裝上去之後，你的 AI 會自動載入 Vercel 官方的部署、Functions、環境變數與除錯最佳實踐，比較不會寫出過時的語法。

- **通用安裝指令**（適用多數支援插件的 Agent）：
  ```bash
  npx plugins add vercel/vercel-plugin
  ```
- **Claude Code 內建安裝**：在 `claude` 對話框直接輸入：
  ```text
  /plugin install vercel
  ```
- **Cursor 內建安裝**：在 Cursor 輸入：
  ```text
  /add-plugin vercel
  ```

> 裝完後可以測試看看：跟你的 AI 說「幫我檢查一下我的 Vercel 登入狀態和專案列表」，如果它能正確回報你的帳號，就代表設定大成功！

---

## 四、直接複製貼給 AI 的 4 段「開箱 Prompt」

把以下內容中的 `【...】` 換成你自己的資料，直接整段貼給你的 Coding Agent！

### Prompt 1：請 AI 依照你的行程打造旅遊網站

```text
請先閱讀 AGENTS.md 與 docs/TRIP_BLUEPRINT.md，並參考 live/202X-05_Sample/（詳細版）與 live/202X-05_Sample_Lite/（精簡版）的架構與風格，幫我製作一趟全新的旅遊行程網站。

【我的旅程資訊】
- 目的地：【例如：韓國首爾 5 天 4 夜】
- 日期：【例如：2026/10/10（六）– 10/14（三）】
- 同行人數：【例如：4 人】
- 想要的版本：【只做詳細版 / 只做精簡版 / 兩版都要並保留頂端切換鈕】
- 是否需要多人記帳分頁：【需要 / 不需要】

【我的粗略行程、航班與飯店資料】
【把你目前的文字筆記、Google 文件內容或航班飯店資訊直接貼在這裡】

【請務必幫我做到以下幾件事】
1. 任何機票訂位代碼、訂房確認碼、旅客真實姓名、私人電話、私人預辦連結都請自動去除，不要寫進網站任何檔案。
2. 所有景點的營業時間、最終入場、門票票價、公休日與交通末班車，請先上網實查最新資訊再寫，查不到請標示「以現場為準」不要瞎猜。
3. 幫我建立在 live/YYYY-MM_<Region>/ 並使用專屬的 localStorage 前綴、CACHE_VERSION、主題色與圖示；如果目的地不是日本，請同步調整幣別、匯率 API、天氣座標時區與攻略教學內容。
4. 做完後幫我確認移除 live/202X-05_Sample/ 與 live/202X-05_Sample_Lite/ 示範資料夾，並幫我跑語法檢查、隱私掃描與手機寬度（375px）畫面驗證。
```

### Prompt 2：請 AI 一步一步帶你部署到 Vercel（公開站 ＋ 私人封存館）

```text
我已經裝好 Vercel CLI（也登入了），但我是新手不太熟 Vercel 後台操作。
請幫我把這個 repo 部署成 AGENTS.md 說的雙區分流架構：
1. 專案 1（travel-website）：Root Directory 設為 live，連結我這個私人 GitHub repo 的 main 分支自動部署，讓旅伴免登入就能開直連網址。
2. 專案 2（travel-archive）：Root Directory 設為 archive，同樣連結 main 分支自動部署，但幫我確認怎麼開啟「Vercel Authentication → All Deployments」讓它只有我本人登入才能看。

請能用 CLI 幫我做的就直接幫我執行；需要我在瀏覽器網頁按按鈕的地方，請用白話一步一步跟我講要點哪裡，我點完再跟你說。
```

### Prompt 3（選配）：請 AI 幫你開通「多人雲端即時記帳」（免費 Upstash Redis）

如果你希望旅伴在各自手機記帳、大家即時同步分帳（免登入），再貼這段給 AI；**如果不想設定資料庫也沒關係，記帳分頁離線本機一樣能用！**

```text
我想啟用 live/api/expenses.js 的多人雲端同步記帳功能，使用 Vercel Marketplace 免費的 Upstash Redis。
請一步一步帶我完成：
1. 在我的 Vercel「travel-website」專案安裝免費方案的 Upstash Redis（確認關閉自動付費升級）。
2. 確認環境變數 KV_REST_API_URL 與 KV_REST_API_TOKEN 已綁定到 Production（與 Preview）環境。
3. 重新部署 live 專案後，幫我實際測試 /api/expenses?trip=<我的tripID> 讀寫是否正常，測試完把測試資料清空。
```

### Prompt 4：日常更新行程 ＆ 回國後封存

- **出發前或旅途中要改行程**：
  ```text
  幫我把 Day 2 下午的【舊景點】改成【新景點】，請順便實查最新營業時間和門票、遞增該行程 sw.js 的 CACHE_VERSION，檢查沒問題後 commit 並 push 讓 Vercel 自動更新。
  ```
- **回國後要把行程封存起來（讓公開網址下架、永久留進自己的封存館）**：
  ```text
  這趟旅程結束了！請照 AGENTS.md 和 docs/TRIP_BLUEPRINT.md 的封存流程：
  1. 先提醒我確認有沒有把最後的記帳結算複製留存。
  2. 用 git mv 把行程搬進 archive/，登記進 archive/trips.js。
  3. 檢查 archive/index.html 本機 file:// 也能正常打開，沒問題再 commit 並 push。
  ```

---

## 五、新手常見問題（QA）

### Q1：我改完行程推上去了，為什麼旅伴手機打開還是舊的？
因為這是離線優先的 PWA，手機會優先讀快取。**每次修改行程文案或程式，一定要升高該行程 `sw.js` 的 `CACHE_VERSION`**（例如 `v1` 改 `v2`）。升版推上去後，旅伴手機連網打開會跳出「行程已更新至最新版本」按鈕，點一下就會換新！

### Q2：公開網址上絕對不能放哪些東西？
即使有 `noindex` 防止搜尋引擎收錄，只要有網址就能打開，所以**公開網址絕不能出現**：
- 訂位代碼（PNR）、機票號碼、訂房確認碼、票券 PIN 碼
- 護照號碼、身分證字號、信用卡號
- 同行旅伴的真實全名、私人手機號碼、民宿房東私人電話
- 含個人驗證 Token 的飯店預辦登錄連結或訂單連結

> 記帳頁面的預設成員名稱只寫「旅伴 1、旅伴 2、旅伴 3」，等上線後由大家在手機裡自行改成暱稱即可。

### Q3：如果我不只去日本（例如去韓國、泰國、歐洲）也能用嗎？
**完全可以！** 只需要在 Prompt 1 告訴你的 AI 目的地與幣別，AI 會幫你改四個地方：
1. `data.js` 的景點、座標與預設匯率。
2. `app.js` 裡的 Open-Meteo `timezone`、匯率 API `https://open.er-api.com/v6/latest/<你的目標幣別>`（如 `KRW`、`THB`、`EUR`）與介面幣別符號。
3. 若有用雲端記帳，在 `live/api/expenses.js` 的 `CURRENCIES` 加上該國幣別代碼。
4. 攻略頁替換成該國的入境、交通卡、退稅與當地語言字卡。

### Q4：Upstash 免費資料庫有什麼限制嗎？
Upstash Redis 免費方案容量對旅遊記帳綽綽有餘，但若**連續 30 天完全沒有任何讀寫**，Upstash 會自動封存（Archive）資料庫省資源（封存前會留備份可還原）。所以旅程結束封存網站前，記得先按「複製結算」把最終帳目存進 LINE 群組或筆記本。

### Q5：完全不懂 Git / Vercel，只想自己在本機用可以嗎？
可以！這個模板所有頁面都不依賴建置工具，你請 AI 改好行程後，直接把整個資料夾壓縮傳給旅伴，或在電腦／手機開啟 `index.html`（`file://`）也能正常看行程、查地址、換匯與本機記帳。
