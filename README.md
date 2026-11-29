# project-kickoff-skills

零後端的 **Project Kickoff Agent Skill**。讓組長直接用自己的 AI Agent 讀取專案背景與文件，快速產出經過結構驗證與敏感資訊掃描的 `kickoff.json`，並建置成可放進 Repo 或 GitHub Pages 分享的多檔靜態 Kickoff 網站。

## 核心設計

- **方便性**：組長不需要部署資料庫或手動填表，由 AI Agent 依 [SKILL.md](.agents/skills/project-kickoff/SKILL.md) 訪談並起草 `kickoff.json`。
- **安全性**：資料完全留在團隊本機與既有 Repo 邊界；建置前自動執行敏感資訊掃描（阻擋常見 API Key、Token、私鑰與含密碼網址）。
- **和一般 AI Chat 的區別**：將開工共識結構化為版本控管的 `kickoff.json`，強制區分「已採用（`accepted`）」與「待確認（`proposed`）」技術決策，並渲染出支援**角色切換、本機開工 Checklist、可複製驗收指令與預填 Issue 回報**的靜態入口網站。

## 快速開始

需要 Node.js 22（>= 22.16）與 npm：

```bash
npm install
npm run kickoff:validate -- .agents/skills/project-kickoff/examples/sample-kickoff.json
npm run kickoff:build -- .agents/skills/project-kickoff/examples/sample-kickoff.json kickoff-site
```

建置完成後會在 `kickoff-site/` 產出：
- `kickoff.json`
- `index.html`
- `style.css`
- `app.js`

本機預覽：

```bash
python -m http.server -d kickoff-site 8080
# 或 npx serve kickoff-site
```

開啟 `http://127.0.0.1:8080` 即可瀏覽。

## 在其他專案中使用此 Skill

1. 將 `.agents/skills/project-kickoff/`（與所需的 `src/domain/document.ts`、`src/domain/publication.ts`）放入專案，或直接以此 Repo 作為 Skill 來源。
2. 對你的 AI Agent 說：「使用 `project-kickoff` skill 幫這個專案建立 Kickoff 網站」。
3. Agent 會蒐集專案目標、工具與分工，產出 `kickoff.json`，跑驗證與密鑰掃描，並建置出靜態網站。

## 驗證指令

```bash
npm run typecheck
npm test
npm run kickoff:validate -- .agents/skills/project-kickoff/examples/sample-kickoff.json
```
