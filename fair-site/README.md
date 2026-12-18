# 園遊會班級攤位網站（免費靜態網站版）

不需要伺服器，放在 **GitHub Pages** 就能免費上線。
點上方選項切換頁面：首頁（點左上角攤位名稱）｜關於我們｜攤位資訊｜商品項目｜AI 客服。
網址會變成 `…/#products` 這種形式，可以直接分享某一頁。

---

## 一、上架到 GitHub Pages（約 10 分鐘，不用寫程式）

上架後，GitHub 專案裡的樣子：

```
fair2027/            ← 專案（repository）
├── index.html       ← 跳轉頁：打開專案網址時，自動帶到 fair-site/
└── fair-site/       ← 整個網站（就是這個資料夾）
```

1. 到 <https://github.com> 註冊並登入。
2. 右上角「＋」→ **New repository**
   - Repository name 取個英文名字，例如 `fair2027`（會出現在網址裡）
   - 選 **Public**（免費帳號的 GitHub Pages 需要公開）
   - 按 **Create repository**
3. 在新的專案頁面點 **uploading an existing file**（或 Add file → Upload files）。
4. 從檔案總管把解壓縮後的 **`fair-site` 資料夾整個拖進去**（不要上傳 zip 檔本身），按下方綠色 **Commit changes**。
5. 建立跳轉頁：Add file → **Create new file**，檔名填 `index.html`，內容貼上下面這段，按 **Commit changes**：

   ```html
   <!DOCTYPE html>
   <meta charset="utf-8">
   <meta http-equiv="refresh" content="0; url=fair-site/">
   <a href="fair-site/">進入網站</a>
   ```
6. 到 **Settings → Pages**：
   - Source 選 **Deploy from a branch**
   - Branch 選 **main**、資料夾選 **/(root)**，按 **Save**
7. 等 1～2 分鐘，重新整理 Settings → Pages，上面會出現網址：
   `https://你的帳號.github.io/fair2027/`
   打開會自動跳到 `…/fair2027/fair-site/`，這就是網站網址，可以做成 QR code 印在海報上。

### 更新網站
之後要換新版本時，一樣 Add file → Upload files，把整個 `fair-site` 資料夾拖進去 → **Commit changes**，同名檔案會被新版蓋掉。

## 二、之後怎麼修改

在 GitHub 專案頁面點進 `fair-site` 資料夾，點開要改的檔案 → 右上角鉛筆圖示 ✏️ → 修改 → **Commit changes**。
1～2 分鐘後網站會自動更新（手機上若沒變，重新整理一下）。

要換圖片：進到 `img` 資料夾 → Add file → Upload files，上傳同名檔案就會蓋掉舊的。

| 檔案 | 內容 |
|---|---|
| `data/info.json` | 攤位名稱、學校、班級、口號、介紹、攤位位置、日期時間、付款方式、開頁公告、統計 ID |
| `data/products.json` | 商品清單（依 `category` 分類顯示）。每項：`name` 品名、`price` 價格、`desc` 文字敘述、`image` 圖片（例如 `img/coffee.jpg`）、`emoji`、`tag`（招牌／限量）、`soldOut`（賣完改 `true`） |
| `data/faq.json` | AI 客服的常見問答（關鍵字 → 回答，`{location}`、`{menu}` 會自動帶入資料） |
| `img/` | 圖片。`hero.jpg` 首頁大圖，`art1～5.jpg` 各頁的圓形裝飾圖（來自簡報模版） |

沒填的欄位，網頁上會顯示灰色虛線提示。

> JSON 格式小提醒：文字要用英文雙引號 `"..."` 包起來，項目之間用英文逗號 `,` 隔開，最後一項後面不能有逗號。
> 改壞的話網頁會變空白，回到 GitHub 用「History」可以找回上一版。

## 三、瀏覽人數統計（Google Analytics，免費）

1. 到 <https://analytics.google.com> 用 Google 帳號登入 → 建立帳戶與「資源」→ 平台選 **網站**，填入你的 GitHub Pages 網址。
2. 完成後會拿到一組 **評估 ID**，長得像 `G-XXXXXXXXXX`。
3. 打開 `data/info.json`，把它填進 `"analyticsId": "G-XXXXXXXXXX"`，Commit。
4. 之後在 Google Analytics 首頁就能看到瀏覽人數、即時在線人數、哪一頁最多人看。
   每一頁會用中文名稱記錄（首頁／關於我們／攤位資訊／商品項目／AI 客服），在「報表 → 參與 → 網頁和畫面」查看。

沒填 `analyticsId` 就不會載入任何統計程式。

## 四、AI 客服（免費）

- 沒設定 AI 時：`chat.js` 用關鍵字回答（`data/faq.json`、商品名稱、分類）。
- 設定 AI 後：問題會送到你自己的 Cloudflare Worker（`worker/ai-worker.js`），由 Cloudflare Workers AI 的 **GLM-4.7-Flash** 模型回答。
- 費用：使用 Cloudflare 每天免費的 10,000 Neurons（大約 300 個問題）。用完當天會自動改用關鍵字回答，不會收費（免費方案不會被扣款）。
- AI 會讀網站上的資料（`data/info.json`、`data/products.json`、`data/faq.json`），改網站內容，AI 的回答也會跟著更新。
- 想讓 AI 多知道一些事（例如老師是誰、推薦組合、注意事項），寫在 `data/info.json` 的 `"aiNotes"`。

### 設定步驟（不需要 API 金鑰）
1. 到 Cloudflare（dash.cloudflare.com）免費註冊。
2. 左側「Workers 和 Pages」→ 建立 → 建立 Worker → 部署。
3. 按「編輯程式碼」，把 `worker/ai-worker.js` 全部貼上取代原本內容 → 部署。
4. Worker 的「設定 → 綁定」→ 新增 →「Workers AI」，變數名稱填 `AI` → 部署。
5. 複製 Worker 網址（`https://xxx.workers.dev`），填進 `data/info.json` 的 `"aiEndpoint"`，Commit。

## 五、在自己電腦預覽

直接雙擊 `index.html` 會讀不到資料（瀏覽器的安全限制）。在 `fair-site` 資料夾裡開終端機執行：

```bash
python3 -m http.server 8000
```

再用瀏覽器打開 <http://localhost:8000>。用 VS Code 的話，裝「Live Server」擴充套件，在 `index.html` 按右鍵 → Open with Live Server 也可以。
