# Kickoff JSON Schema Guide

`kickoff.json` wraps the project's canonical `KickoffDocument` contract (`src/domain/document.ts`) with static-site metadata (`meta`) and optional onboarding micro-exercises (`concepts`).

The machine-readable **JSON Schema (Draft 2020-12)** is located at [kickoff.schema.json](./kickoff.schema.json).

## Complete `kickoff.json` Structure

Every field name supported by the validator is shown below (no omitted placeholders):

```json
{
  "meta": {
    "projectName": "專案名稱（必填，1-200 字元）",
    "tagline": "一句話說明專案目標（選填，0-400 字元）",
    "version": "v1.0.0（必填，1-64 字元）",
    "updatedAt": "2026-11-29（必填，YYYY-MM-DD 或 ISO-8601）",
    "lead": "負責人名稱或角色（必填，1-200 字元，避免使用個人信箱）",
    "repoUrl": "https://github.com/org/repo（選填，http/https 且不含帳密）",
    "feedbackUrl": "https://github.com/org/repo/issues/new（選填，僅 https://github.com/.../issues/new 會自動預填參數）",
    "locale": "zh-TW（選填，en 或 zh-TW）",
    "repoBranch": "main（選填，主要或整合分支名稱，0-120 字元）",
    "workflow": "從 main 建立 feature/<topic> 分支並透過 PR 審查合併（選填，0-1000 字元）",
    "channels": [
      {
        "label": "GitHub Discussions",
        "url": "https://github.com/org/repo/discussions"
      }
    ],
    "changelog": [
      {
        "version": "v1.0.0",
        "date": "2026-11-29",
        "summary": "建立初版開工文件與首次驗收範例。"
      }
    ],
    "draft": false
  },
  "document": {
    "summary": {
      "problem": "要解決的核心問題（必填，1-4000 字元）",
      "targetUsers": "目標使用者或開發角色（必填，1-4000 字元）",
      "constraints": "已知技術或專案限制（欄位必填，可為空字串，0-4000 字元）",
      "mvpScope": "本次 MVP 交付範圍（必填，1-4000 字元）",
      "outOfScope": "明確不做的項目（欄位必填，可為空字串，0-4000 字元）"
    },
    "scenario": {
      "scenarioId": "demo-v1（必填，1-128 字元）",
      "input": "重現 Demo 所需的輸入資料（必填，1-4000 字元）",
      "expectedOutcome": "預期輸出或狀態（必填，1-4000 字元）",
      "verification": "單行驗證指令（必填，1-4000 字元，不可含換行或管線執行 shell）"
    },
    "architecture": {
      "nodes": [
        {
          "id": "input-node",
          "name": "資料輸入",
          "description": "讀取樣本資料（0-2000 字元）。"
        },
        {
          "id": "output-node",
          "name": "結果輸出",
          "description": "產生並驗證契約格式。"
        }
      ],
      "edges": [
        {
          "id": "input-to-output",
          "fromNodeId": "input-node",
          "toNodeId": "output-node",
          "label": "JSON payload"
        }
      ],
      "primaryFlow": [
        "input-to-output"
      ]
    },
    "workRoles": [
      {
        "id": "backend",
        "name": "後端工程師",
        "responsibility": "維護資料契約與驗證流程（1-2000 字元）。"
      }
    ],
    "technologyDecisions": [
      {
        "id": "json-contract",
        "name": "JSON 資料契約",
        "status": "accepted",
        "ownerRoleId": "backend",
        "rationale": "採用理由（accepted 時必填，0-2000 字元）",
        "sourceRefs": [
          "https://example.org/docs"
        ],
        "openQuestion": "待確認問題（proposed 時必填，其他可為空字串，0-2000 字元）",
        "prerequisites": [
          "確認本機已安裝 Node.js 20+"
        ],
        "setupRef": "docs/setup.md"
      }
    ],
    "tasks": [
      {
        "id": "verify-contract",
        "title": "驗證資料契約輸出",
        "ownerRoleId": "backend",
        "nodeId": "output-node",
        "dependsOnIds": [],
        "requiredDecisionIds": [
          "json-contract"
        ],
        "acceptance": "執行驗證指令並確認輸出符合契約（1-2000 字元）。"
      }
    ],
    "template": {
      "templateId": "starter-template",
      "pinnedRef": "v1.0.0",
      "quickstartRef": "docs/quickstart.md",
      "scenarioId": "demo-v1"
    }
  },
  "concepts": [
    {
      "conceptKey": "contract-check",
      "title": "契約測試",
      "decisionId": "json-contract",
      "explanation": "說明為何採用此技術及核心觀念（1-2000 字元）。",
      "exercise": "讓組員在接手首張任務前動手驗證的小練習（1-2000 字元）。",
      "reference": "https://example.org/reference"
    }
  ]
}
```

## Field Rules

### 1. `meta` (Site & Collaboration Metadata)
- Required strings: `projectName` (`1..200`), `version` (`1..64`), `updatedAt` (`YYYY-MM-DD` or ISO-8601, `max 64`), `lead` (`1..200`).
- Optional strings:
  - `tagline` (`0..400`)
  - `repoUrl` (`0..2048`, `http://` or `https://` without inline credentials)
  - `feedbackUrl` (`0..2048`, `http://` or `https://` without inline credentials; `https://github.com/<owner>/<repo>/issues/new` enables pre-filled issue links)
  - `locale`: `"en"` or `"zh-TW"` (controls static-site UI language)
  - `repoBranch` (`0..120`, e.g. `"main"`, `"develop"`)
  - `workflow` (`0..1000`, concise branching/PR workflow description)
- Optional boolean: `draft` (automatically injected as `true` by `build-site.mjs --allow-draft`; omit from committed files).
- Optional arrays:
  - `channels[]` (`max 10`): each item requires `label` (`1..80`) and `url` (`http(s)://`, `1..2048`).
  - `changelog[]` (`max 30`): each item requires `version` (`1..64`), `date` (`1..64`, recommended `YYYY-MM-DD`), and `summary` (`1..1000`).

### 2. `document.summary`
- All 5 keys (`problem`, `targetUsers`, `constraints`, `mvpScope`, `outOfScope`) MUST be present as strings (`max 4000` each).
- `problem`, `targetUsers`, and `mvpScope` must be non-empty in strict publish mode.
- `constraints` and `outOfScope` may be `""` if none apply.

### 3. `document.scenario` (First Reproducible Demo)
- All 4 keys (`scenarioId` `1..128`, `input`, `expectedOutcome`, `verification` `1..4000`) are required and non-empty.
- `verification` MUST be a single-line command with no newlines, ANSI escape codes, BiDi/invisible characters, or remote pipe-to-shell constructs (`curl ... | sh`, `powershell -enc`, `base64 -d | sh`).

### 4. `document.architecture`
- `nodes[]` (`1..100`): `{ id (1..64), name (1..200), description (0..2000) }`. IDs must be unique.
- `edges[]` (`0..200`): `{ id (1..64), fromNodeId, toNodeId, label (1..200) }`. IDs must be unique; `fromNodeId` and `toNodeId` must exist in `nodes[]`. Additional branching edges outside `primaryFlow` are allowed.
- `primaryFlow[]` (`0..200`): ordered edge IDs; required when `edges.length > 0` or `nodes.length > 1`. Each edge's `fromNodeId` must equal the previous edge's `toNodeId`.

### 5. `document.workRoles[]`
- `1..50` items: `{ id (1..64), name (1..200), responsibility (1..2000) }`. IDs must be unique.

### 6. `document.technologyDecisions[]`
- `0..100` items; all 9 keys must exist on each item:
  - `id` (`1..64`, unique), `name` (`1..200`), `status` (`"accepted" | "proposed" | "superseded"`), `ownerRoleId` (must exist in `workRoles[]`).
  - `rationale` (`0..2000`, required non-empty when `status === "accepted"`).
  - `setupRef` (`0..2048`, required non-empty when `status === "accepted"`; must be a valid `http(s)://` URL without credentials or a safe repo-relative path without leading `/` or `..`).
  - `openQuestion` (`0..2000`, required non-empty when `status === "proposed"`).
  - `sourceRefs[]` (`0..50` strings, `max 2048` each; safe repo-relative paths or `http(s)://` URLs).
  - `prerequisites[]` (`0..50` strings, `max 1000` each; checked for risky shell patterns and BiDi characters).

### 7. `document.tasks[]`
- `1..100` items; all 7 keys must exist on each item:
  - `id` (`1..64`, unique), `title` (`1..200`), `ownerRoleId` (exists in `workRoles[]`), `nodeId` (exists in `architecture.nodes[]`), `acceptance` (`1..2000`).
  - `dependsOnIds[]` (`0..50` task IDs; must exist in `tasks[]` and form an acyclic graph).
  - `requiredDecisionIds[]` (`0..50` decision IDs; must exist in `technologyDecisions[]`, and in strict mode every referenced decision must have `status === "accepted"`).

### 8. `document.template` (Optional)
- May be omitted or `null`.
- When provided as an object, requires `templateId` (`1..128`), `pinnedRef` (`1..128`), `quickstartRef` (safe repo-relative path or `http(s)://` URL, `1..2048`), and `scenarioId` (must equal `document.scenario.scenarioId`).

### 9. `concepts[]` (Optional)
- `0..50` items; all 6 keys must exist on each item:
  - `conceptKey` (`1..64`, unique), `title` (`1..200`), `decisionId` (must exist in `technologyDecisions[]`), `explanation` (`1..2000`), `exercise` (`1..2000`), `reference` (`0..2048`, `""` or `http(s)://` URL without credentials).

## CLI Scripts

All scripts are zero-dependency and run with Node.js `>= 20`:

1. **Cold-start scaffolding (`init-kickoff.mjs`)**
   ```bash
   node <skill-dir>/scripts/init-kickoff.mjs <output-kickoff.json> [--locale en|zh-TW] [--project "Project Name"] [--force]
   ```
   Creates a valid starter `kickoff.json` template (safe to validate and customize instead of writing the JSON skeleton from scratch).

2. **Schema & secret validation (`validate-kickoff.mjs`)**
   ```bash
   node <skill-dir>/scripts/validate-kickoff.mjs <kickoff.json> [--allow-draft]
   ```
   - Default mode enforces full publication readiness.
   - `--allow-draft` permits incomplete `REQUIRED_FIELD` values and `TECHNOLOGY_PENDING` references while still enforcing schema structure, reference integrity, flow/cycle rules, and secret/command security checks.

3. **Static site builder (`build-site.mjs`)**
   ```bash
   node <skill-dir>/scripts/build-site.mjs <kickoff.json> <output-dir> [--allow-draft] [--single-file]
   ```
   - Default mode writes a multi-file static site (`kickoff.json`, `index.html`, `style.css`, `app.js`) to `<output-dir>`.
   - `--single-file` bundles the CSS, JS, and validated `kickoff.json` payload directly into a single self-contained `index.html` file for air-gapped environments, chat attachments, or direct `file://` sharing.
   - `--allow-draft` runs draft validation and adds `meta.draft = true` so the site displays a visible Draft Preview watermark banner.

## Security & Secret Guardrails

The validator enforces:
- **1 MiB max input size** and rejects symlinks and prototype-pollution JSON keys (`__proto__`, `constructor`, `prototype`).
- **BiDi & Control-Char rejection**: blocks Unicode BiDi overrides and zero-width characters across all fields, and control chars / newlines in single-line command and URL fields.
- **Secret Scanner** (scans both keys and values, never echoing secret plaintext):
  - Private keys (PEM, PGP, PuTTY, Age)
  - OpenAI, Anthropic, Google, AWS (`AKIA`/`ASIA`/`AROA`), Supabase (`sbp_`/`sb_secret_`), JWTs, GitHub, GitLab, Stripe (`sk_live_`/`rk_live_`/`whsec_`), npm, PyPI, Hugging Face, SendGrid, Slack/Discord tokens & webhooks
  - Inline URL credentials (`user:pass@host` or `token@host`), sensitive URL query params (`api_key`, `token`, `password`, `sig`), `Bearer`/`Basic` headers, and generic `API_KEY=...` / `PASSWORD=...` / `SECRET=...` assignments (with placeholder allowlist like `YOUR_API_KEY`, `EXAMPLE`, `<...>`, `${...}`).
