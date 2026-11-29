# project-kickoff-skills

> 語言：[English](README.md) | **繁體中文版**

零後端的 **Project Kickoff Agent Skill**。讓組長直接用自己的 AI Agent 讀取專案背景、文件與 Repo 內容，快速產出經過結構驗證與敏感資訊掃描的 `kickoff.json`，並建置成可放進 Repo 或 GitHub Pages 分享的多檔靜態 Kickoff 網站（`index.html`、`style.css`、`app.js`、`kickoff.json`）。

## 為什麼做成 Skill，而不是一般 AI Chat 或獨立 SaaS？

- **方便性**：不需要額外部署資料庫、管帳號或手動填表；只要由 AI Agent 依 [SKILL.md](.agents/skills/project-kickoff/SKILL.md) 整理上下文，確認摘要後幾分鐘內就能建置出網站。
- **安全性與資料邊界**：專案資料完全留在團隊本機與既有 Repo 邊界內，建置前由確定性腳本自動檢查資料契約、敏感資訊與高風險指令。
- **與一般 AI Chat 的區別**：不再是一次性聊天紀錄，而是隨 Git 版本控管的開工入口——強制區分「已採用（`accepted`）」與「待確認（`proposed`）」技術決策，並提供**角色切換、本機 `localStorage` 開工 Checklist、可複製驗收指令與預填 GitHub Issue 回報**。

## 安全防護機制

- **Prompt Injection 防護與人工確認閘門**：[SKILL.md](.agents/skills/project-kickoff/SKILL.md) 明定 Repo 檔案與筆記一律視為不可信資料、禁止讀取 `.env*` 或私鑰檔案，且在建置前強制向負責人列出已採用／待確認決策、逐字驗收指令與外部連結供確認。
- **敏感資訊掃描**：攔截常見金鑰與權杖（OpenAI、Anthropic、AWS、Google、Supabase、Stripe、GitHub、GitLab、npm、PyPI、Hugging Face、SendGrid、Slack／Discord Webhook）、JWT、私鑰、`Bearer`/`Basic` 標頭、含認證資訊的網址／查詢參數，以及明文 `PASSWORD=`/`API_KEY=` 指派，且日誌絕不回顯密鑰明文。
- **指令與網址安全**：禁止單行驗收指令包含換行、ANSI 轉義碼、Unicode BiDi 隱藏字元或危險管線指令（如 `curl ... | sh`、`powershell -enc`）；GitHub Issue 預填嚴格限縮於 `https://github.com`；外部按鈕會顯示目標網域供核對。
- **靜態站與建置器加固**：內建嚴格 `Content-Security-Policy` 與 `no-referrer`、純 DOM 渲染（零 `innerHTML`）、以路徑隔離且防汙染的 `localStorage`、防符號連結（symlink）與防誤覆蓋檢查，以及 `--allow-draft` 草稿預覽浮水印橫幅。

## 快速開始

需要 Node.js 22（`>= 22.16.0`）與 npm：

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
# 或：npx serve kickoff-site
```

開啟 `http://127.0.0.1:8080` 即可瀏覽。

## 在其他專案中使用此 Skill

1. 將 `.agents/skills/project-kickoff/`（以及 `src/domain/document.ts`、`src/domain/publication.ts`）放入你的專案，或直接以此 Repo 作為 Skill 來源。
2. 對你的 AI Agent 說：「使用 `project-kickoff` skill 幫這個專案建立 Kickoff 網站」。
3. 確認負責人審閱摘要（技術決策、逐字指令與外部連結）後建置，並透過 GitHub Pages 或公司內部靜態主機分享。

## 驗證指令

```bash
npm run typecheck
npm test
npm run kickoff:validate -- .agents/skills/project-kickoff/examples/sample-kickoff.json
```
