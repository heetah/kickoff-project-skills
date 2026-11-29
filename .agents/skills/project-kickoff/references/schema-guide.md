# Kickoff JSON Schema Guide

`kickoff.json` wraps the project's canonical `KickoffDocument` contract (`src/domain/document.ts`) with lightweight static-site metadata (`meta`) and optional onboarding micro-exercises (`concepts`).

## Top-Level Structure

```json
{
  "meta": {
    "projectName": "專案名稱（必填，最多 200 字元）",
    "tagline": "一句話說明專案目標（選填，最多 400 字元）",
    "version": "v1.0.0（必填，最多 64 字元）",
    "updatedAt": "2026-11-29（必填，YYYY-MM-DD 或 ISO-8601）",
    "lead": "負責人名稱或角色（必填，避免使用個人信箱）",
    "repoUrl": "https://github.com/org/repo（選填，http/https 且不含帳密）",
    "feedbackUrl": "https://github.com/org/repo/issues/new（選填，僅 https://github.com/.../issues/new 會自動預填參數）"
  },
  "document": {
    "summary": { ... },
    "scenario": { ... },
    "architecture": { ... },
    "workRoles": [ ... ],
    "technologyDecisions": [ ... ],
    "tasks": [ ... ],
    "template": null
  },
  "concepts": [ ... ]
}
```

## Field Rules (`document`)

1. **`summary`**
   - `problem`, `targetUsers`, `constraints`, `mvpScope`, `outOfScope`.
2. **`scenario`** (First reproducible Demo)
   - `scenarioId`, `input`, `expectedOutcome`, `verification`.
   - `verification` MUST be a single-line command with no newlines, ANSI escape codes, BiDi control characters, or remote pipe-to-shell constructs (`curl ... | sh`, `powershell -enc`, etc.).
3. **`architecture`**
   - `nodes[]` (max 100), `edges[]` (max 200), `primaryFlow[]` (connected edge path).
4. **`workRoles[]`** (max 50)
   - `{ id, name, responsibility }`.
5. **`technologyDecisions[]`** (max 100)
   - `status`: `"accepted"` | `"proposed"` | `"superseded"`.
   - `sourceRefs[]` and `setupRef` MUST be valid `http(s)://` URLs (without inline credentials) or safe repo-relative paths (no `..` traversal or leading `/`).
   - `openQuestion`: required if `status === "proposed"`.
6. **`tasks[]`** (max 100)
   - `dependsOnIds` must be acyclic; in strict publish mode, `requiredDecisionIds` must reference `"accepted"` decisions.
7. **`template`** (optional, `null` if none)
   - `quickstartRef` follows the same safe URL / repo-relative path rule; `scenarioId` must match `scenario.scenarioId`.

## Security & Secret Guardrails

The validator enforces:
- **1 MiB max input size** and rejects symlinks and prototype-pollution JSON keys (`__proto__`, `constructor`, `prototype`).
- **BiDi & Control-Char rejection**: blocks Unicode BiDi overrides and zero-width characters across all fields, and control chars / newlines in single-line command and URL fields.
- **Secret Scanner** (scans both keys and values, never echoing secret plaintext):
  - Private keys (PEM, PGP, PuTTY, Age)
  - OpenAI, Anthropic, Google, AWS (`AKIA`/`ASIA`/`AROA`), Supabase (`sbp_`/`sb_secret_`), JWTs, GitHub, GitLab, Stripe (`sk_live_`/`rk_live_`/`whsec_`), npm, PyPI, Hugging Face, SendGrid, Slack/Discord tokens & webhooks
  - Inline URL credentials (`user:pass@host` or `token@host`), sensitive URL query params (`api_key`, `token`, `password`, `sig`), `Bearer`/`Basic` headers, and generic `API_KEY=...` / `PASSWORD=...` / `SECRET=...` assignments (with placeholder allowlist like `YOUR_API_KEY`, `EXAMPLE`, `<...>`, `${...}`).
