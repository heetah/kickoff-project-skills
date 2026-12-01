# project-kickoff-skills

> 語言：[English](README.md) | **繁體中文版**

**零後端、零外部依賴的 Project Kickoff Agent Skill**，可快速移植到 **Claude Code、Codex (GPT)、Antigravity (Gemini)、Cursor** 與任何支援 `SKILL.md` 的 AI Agent 環境。讓組長直接用自己的 AI Agent 讀取專案背景與 Repo 文件，快速產出經過結構驗證與敏感資訊掃描的 `kickoff.json`，並建置成多檔靜態 Kickoff 網站（`index.html`、`style.css`、`app.js`、`kickoff.json`）。

## 貼上連結即可安裝（跨主流 AI Agent）

在 **Claude、Codex、Antigravity 或 Cursor** 對話中，直接貼上這句話即可：

> 請從 `https://github.com/heetah/kickoff-project-skills` 幫我把 `project-kickoff` skill 安裝到目前專案（或全域環境），並驗證可正常運作。

### 給 AI Agent 的標準安裝步驟

`.agents/skills/project-kickoff/` 資料夾**完全自包含、零 npm 依賴**（只需 Node.js `>= 20`）。Agent 讀到此 Repo 後可依下列步驟自動整理進系統：

1. 建立暫存目錄並 clone 本倉庫、執行零依賴安裝腳本（會複製 `.agents/skills/project-kickoff/` 並執行自動自我驗證），最後清除暫存目錄：

   **macOS / Linux（bash / zsh）：**
   ```bash
   TMP_DIR=$(mktemp -d)
   git clone --depth 1 https://github.com/heetah/kickoff-project-skills.git "$TMP_DIR"
   node "$TMP_DIR/scripts/install-skill.mjs" --target <agent> --project-dir <使用者專案路徑>
   rm -rf "$TMP_DIR"
   ```

   **Windows（PowerShell）：**
   ```powershell
   $tmpDir = Join-Path $env:TEMP "kickoff-project-skills-$(Get-Random)"
   git clone --depth 1 https://github.com/heetah/kickoff-project-skills.git $tmpDir
   node "$tmpDir\scripts\install-skill.mjs" --target <agent> --project-dir <使用者專案路徑>
   Remove-Item -Recurse -Force $tmpDir
   ```

   若要安裝到全域（所有專案共用），加上 `--global`。安裝器預設會拒絕覆寫非空的非 Skill 目錄（除非明確加上 `--force`），且永遠封鎖 `.git`、`package.json` 以及本 Skill 來源／倉庫上層目錄。

> **多人共用倉庫建議**：在團隊共用的 Git 倉庫中，建議只安裝到單一目標——尤其是 `--target agents`（`.agents/skills/project-kickoff` 跨工具開放標準路徑）——而不是 `--target all`，避免在 `.agents/`、`.claude/` 與 `.cursor/` 同時提交多份重複檔案。

| Agent 環境 | `--target` | 專案層級路徑 | 全域路徑（`--global`） |
| --- | --- | --- | --- |
| **Antigravity (Gemini)** | `antigravity` | `.agents/skills/project-kickoff` | `~/.gemini/config/skills/project-kickoff` |
| **Claude Code** | `claude` | `.claude/skills/project-kickoff` | `~/.claude/skills/project-kickoff` |
| **Codex (OpenAI / GPT)** | `codex` | `.agents/skills/project-kickoff` | `~/.codex/skills/project-kickoff` |
| **Cursor** | `cursor` | `.cursor/skills/project-kickoff` | `~/.cursor/skills/project-kickoff` |
| **開放標準 / 多環境** | `agents` / `all` | `.agents/skills/project-kickoff`（或同時安裝上述） | `~/.agents/skills/project-kickoff` |

也可以直接把 `.agents/skills/project-kickoff/` 複製到任何 skills 目錄，免 `npm install` 直接驗證：

```bash
node <已安裝的-skill-目錄>/scripts/validate-kickoff.mjs <已安裝的-skill-目錄>/examples/sample-kickoff.json
```

## 為什麼做成 Skill，而不是一般 AI Chat 或獨立 SaaS？

- **方便性**：不需要額外部署資料庫、管帳號或手動填表；只要由 AI Agent 依 [SKILL.md](.agents/skills/project-kickoff/SKILL.md) 整理上下文，確認摘要後幾分鐘內就能建置出網站。
- **安全性與資料邊界**：專案資料完全留在團隊本機與既有 Repo 邊界內，建置前由確定性腳本自動檢查資料契約、敏感資訊與高風險指令。
- **與一般 AI Chat 的區別**：不再是一次性聊天紀錄，而是隨 Git 版本控管的開工入口——強制區分「已採用（`accepted`）」與「待確認（`proposed`）」技術決策，並提供**角色切換、本機 `localStorage` 開工 Checklist、可複製驗收指令與預填 GitHub Issue 回報**。

## 安全防護機制

- **Prompt Injection 防護與人工確認閘門**：[SKILL.md](.agents/skills/project-kickoff/SKILL.md) 明定 Repo 檔案與筆記一律視為不可信資料、禁止讀取 `.env*` 或私鑰檔案，且在建置前強制向負責人列出已採用／待確認決策、逐字驗收指令與外部連結供確認。
- **敏感資訊掃描**：攔截常見金鑰與權杖（OpenAI、Anthropic、AWS、Google、Supabase、Stripe、GitHub、GitLab、npm、PyPI、Hugging Face、SendGrid、Slack／Discord Webhook）、JWT、私鑰、`Bearer`/`Basic` 標頭、含認證資訊的網址／查詢參數，以及明文 `PASSWORD=`/`API_KEY=` 指派，且日誌絕不回顯密鑰明文。
- **指令與網址安全**：禁止單行驗收指令包含換行、ANSI 轉義碼、Unicode BiDi 隱藏字元或危險管線指令（如 `curl ... | sh`、`powershell -enc`）；GitHub Issue 預填嚴格限縮於 `https://github.com`；外部按鈕會顯示目標網域供核對。
- **靜態站與建置器加固**：內建嚴格 `Content-Security-Policy` 與 `no-referrer`、純 DOM 渲染（零 `innerHTML`）、以路徑隔離且防汙染的 `localStorage`、防符號連結（symlink）與防誤覆蓋檢查，以及 `--allow-draft` 草稿預覽浮水印橫幅。

## 本機試用（免 `npm install`）

只需 Node.js `>= 20`：

```bash
# 產生新的 kickoff.json 起手模板（支援 --locale en 或 zh-TW）
node .agents/skills/project-kickoff/scripts/init-kickoff.mjs kickoff/kickoff.json --locale zh-TW

# 驗證雙語範例（繁體中文或英文）
node .agents/skills/project-kickoff/scripts/validate-kickoff.mjs .agents/skills/project-kickoff/examples/sample-kickoff.json
node .agents/skills/project-kickoff/scripts/validate-kickoff.mjs .agents/skills/project-kickoff/examples/sample-kickoff.en.json

# 建置多檔靜態網站，或加上 --single-file 產出單檔離線 HTML
node .agents/skills/project-kickoff/scripts/build-site.mjs .agents/skills/project-kickoff/examples/sample-kickoff.json kickoff-site
node .agents/skills/project-kickoff/scripts/build-site.mjs .agents/skills/project-kickoff/examples/sample-kickoff.json kickoff-single --single-file

python -m http.server -d kickoff-site 8080
```

開啟 `http://127.0.0.1:8080` 即可瀏覽（或直接開啟 `kickoff-single/index.html` 進行離線／通訊軟體分享）。

- **雙語介面與 Schema**：透過 `meta.locale` 切換 `"en"` 或 `"zh-TW"`（完整欄位定義請見 [kickoff.schema.json](.agents/skills/project-kickoff/references/kickoff.schema.json) 與 [schema-guide.md](.agents/skills/project-kickoff/references/schema-guide.md)）。
- **目標 Repo CI 與 GitHub Pages**：可將 [kickoff-pages.yml](.agents/skills/project-kickoff/references/kickoff-pages.yml) 複製到目標倉庫的 `.github/workflows/kickoff-pages.yml`，在 PR 自動驗證並於 `main` 自動發佈到 GitHub Pages。

## 開發與測試

若要修改本倉庫並執行完整測試：

```bash
npm ci
npm run typecheck
npm test
npm run kickoff:init -- /tmp/demo-kickoff.json
npm run kickoff:validate -- .agents/skills/project-kickoff/examples/sample-kickoff.json
```
