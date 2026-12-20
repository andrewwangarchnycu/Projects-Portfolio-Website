# Portfolio Web

英文作品集靜態網站（純 HTML / CSS / JS，無需建置），可直接部署到 GitHub Pages。

## 檔案結構

```
index.html          首頁：熱場 → 風速 (CFD) → 綠覆率 輪替背景（游標 / 觸控互動）+ 顆粒，名字與 Work / About / Contact 三個玻璃按鈕
work.html           作品索引（類別篩選；第一個精選作品為橫幅）
about.html          簡介、學經歷、Code & Publications、技能
contact.html        Email、LinkedIn、Portfolio / CV PDF
project.html        作品詳細頁（依 ?id= 讀取 js/projects.js 的資料）
css/style.css       基礎樣式
css/home.css        首頁樣式（liquid glass 按鈕）
css/editorial.css   內頁樣式（黑白編排；圖片灰階，hover / 手機點一下變彩色）
js/projects.js      ★ 作品內容：新增 / 修改作品只改這個檔
js/demo-data.js     範例地圖與圖表資料（示意用，請換成真實資料）
js/home.js          首頁背景（熱場、風速、綠覆率、顆粒）
js/work.js          作品索引邏輯
js/tone.js          手機點選變彩色（第一下變色、第二下開啟）
js/vt.js            換頁轉場：首頁↔內頁 名字標題接力 + 彩色褪成黑白；內頁之間柔焦溶接
js/project.js       詳細頁邏輯（地圖、圖表、HF Space、影片、圖庫）
assets/img/         圖片（目前為佔位圖）
assets/video/       影片
.nojekyll           讓 GitHub Pages 不經 Jekyll 處理
```

## 本機預覽

直接雙擊 `index.html` 可瀏覽大部分內容；3D YouBike 地圖需讀取 `data/` 檔案，必須用本機伺服器：

```bash
python -m http.server 8000
# 開啟 http://localhost:8000
```

## 臺中 YouBike 3D 六角網格（demos/youbike-hex/）

- 網頁載入時直接抓臺中市開放資料即時 API；失敗時改用 `data/youbike-taichung-snapshot.json`。
- 網格：EPSG:3826、平頂六角、內接半徑 250 m，覆蓋臺中市界（10,779 格）。
- 重建網格 / 更新快照（需 `pip install shapely pyproj`）：

  ```bash
  python scripts/build_taichung_hex.py
  ```

## CARTO 底圖 API key

`js/config.js` 的 `cartoKey` 會隨每次圖磚請求送出，屬公開資訊。請到 CARTO Basemaps dashboard 設定
**website restrictions**，只允許 `<帳號>.github.io` 與 `localhost`，避免他人盜用額度。

## 新增 / 修改作品

編輯 `js/projects.js` 的 `PROJECTS` 陣列，複製一個物件改內容即可。

- `sample: true` 會顯示「Sample」標籤，換成真實內容後刪掉此行。
- `featured: true` 會排在最前面。
- `category` 必須是 `CATEGORIES` 中的 key：`ml`、`text-image`、`gis`、`urban-viz`、`urban-solutions`。
- 圖片放 `assets/img/`，在 `cover` 或 `gallery.images[].src` 填路徑。建議寬 1600px、WebP 或 JPG、單張 < 500 KB。
- 影片：小檔 MP4 放 `assets/video/`；大檔建議上傳 YouTube 後貼網址（GitHub 單檔上限 100 MB）。

## 在網頁中展示 ML 模型（Hugging Face Spaces）

GitHub Pages 只能放靜態檔案，無法執行 Python 模型。做法：

1. 在 <https://huggingface.co/new-space> 建立 Space，選 **Gradio**（或 Docker 搭配 FastAPI）。
2. 上傳 `app.py`、`requirements.txt` 與模型權重（大檔用 Git LFS）。
3. Space 上線後網址為 `https://<帳號>-<space名稱>.hf.space`。
4. 填入 `js/projects.js` 該作品 `hf-space` 區塊的 `src`。

注意：免費 CPU Space 閒置會休眠，首次開啟需等待約 1 分鐘；GNN 推論若需 GPU，免費方案可能太慢，可改為展示預先計算的結果。

## 部署到 GitHub Pages

1. 在 GitHub 建立新 repository：
   - 名稱 `<帳號>.github.io` → 網址為 `https://<帳號>.github.io/`
   - 其他名稱（例如 `portfolio`）→ 網址為 `https://<帳號>.github.io/portfolio/`
2. 在此資料夾執行：

   ```bash
   git init
   git add .
   git commit -m "Initial portfolio"
   git branch -M main
   git remote add origin https://github.com/<帳號>/<repo>.git
   git push -u origin main
   ```

3. GitHub repo → **Settings → Pages** → Source 選 **Deploy from a branch**，Branch 選 `main`、資料夾 `/ (root)` → Save。
4. 約 1–2 分鐘後網站上線。之後每次 `git push` 都會自動更新。

## 待替換清單

- [ ] `about.html`：個人簡介、學經歷；`contact.html`：LinkedIn
- [ ] `assets/cv.pdf`：履歷
- [ ] `assets/portfolio.pdf`：作品集 PDF（建議 < 20 MB）
- [ ] `js/projects.js`：範例作品（`sample: true`）換成真實內容
- [ ] `assets/img/`：佔位圖換成作品圖（PI-ST-GNN 可放論文圖：預測 vs 模擬 UTCI、訓練曲線、Pareto front、人行動線）
- [ ] `js/demo-data.js`：範例地圖 / 圖表資料換成真實 GeoJSON
