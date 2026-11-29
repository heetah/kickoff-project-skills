# Kickoff JSON Schema Guide

`kickoff.json` wraps the project's canonical `KickoffDocument` contract (`src/domain/document.ts`) with lightweight static-site metadata (`meta`) and optional onboarding micro-exercises (`concepts`).

## Top-Level Structure

```json
{
  "meta": {
    "projectName": "專案名稱（必填）",
    "tagline": "一句話說明專案目標（選填，預設空字串）",
    "version": "v1.0.0（必填）",
    "updatedAt": "2026-11-29（YYYY-MM-DD 或 ISO 日期，必填）",
    "lead": "負責人名稱或角色（必填）",
    "repoUrl": "https://github.com/org/repo（選填，空字串省略）",
    "feedbackUrl": "https://github.com/org/repo/issues/new（選填，空字串省略）"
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
   - `problem`: What problem this project solves.
   - `targetUsers`: Primary users or beneficiaries.
   - `constraints`: Key technical, timeline, data, or compliance constraints.
   - `mvpScope`: What is included in the first deliverable.
   - `outOfScope`: Explicit non-goals to prevent scope creep.

2. **`scenario`** (First reproducible Demo)
   - `scenarioId`: Stable ID (e.g. `cv-demo-v1`).
   - `input`: Exact sample input.
   - `expectedOutcome`: Observable output.
   - `verification`: Command or steps to verify pass/fail.

3. **`architecture`**
   - `nodes[]`: `{ id, name, description }` — system components or stages.
   - `edges[]`: `{ id, fromNodeId, toNodeId, label }` — data/control flow between nodes.
   - `primaryFlow[]`: Ordered array of edge IDs forming a single connected main path (`edge[i].toNodeId === edge[i+1].fromNodeId`).

4. **`workRoles[]`**
   - `{ id, name, responsibility }` — engineering/project roles used for the role switcher on the static site.

5. **`technologyDecisions[]`**
   - `id`: Stable kebab-case ID.
   - `name`: Tool, framework, protocol, or standard name.
   - `status`: `"accepted"` | `"proposed"` | `"superseded"`.
   - `ownerRoleId`: Must match an ID in `workRoles`.
   - `rationale`: Why this tool is chosen or considered.
   - `sourceRefs[]`: Official docs or internal doc links (never invent URLs).
   - `openQuestion`: Required if `status === "proposed"`; empty string if settled.
   - `prerequisites[]`: Concrete setup steps teammates must complete locally.
   - `setupRef`: Path or URL to setup instructions (e.g. `README.md`).

6. **`tasks[]`**
   - `id`, `title`, `ownerRoleId`, `nodeId`, `dependsOnIds[]`, `requiredDecisionIds[]`, `acceptance`.
   - In strict publication mode, every decision referenced in `requiredDecisionIds` MUST have `status === "accepted"`.
   - `dependsOnIds` must be acyclic.

7. **`template`** (optional, `null` if none)
   - `{ templateId, pinnedRef, quickstartRef, scenarioId }`.
   - If provided, `template.scenarioId` must match `scenario.scenarioId`.

## Optional `concepts[]`

Each entry provides a concise adjacent-knowledge micro-exercise linked to an adopted technology decision:

```json
{
  "conceptKey": "contract-testing",
  "title": "契約測試",
  "decisionId": "json-contract",
  "explanation": "簡短說明為什麼這項概念有助於完成第一項任務。",
  "exercise": "一個 10-15 分鐘內可做完的小練習。",
  "reference": "https://docs.python.org/3/library/unittest.html"
}
```

## Secret & Privacy Guardrails

The validator scans all string values in `kickoff.json` and rejects common secret patterns:
- OpenAI / GitHub / Slack / AWS / Google API keys & tokens
- Private key blocks (`-----BEGIN ... PRIVATE KEY-----`)
- Database/service URLs containing inline credentials (`postgres://user:pass@host`)
- Bearer tokens or explicit `secret`/`password`/`token` assignments with real-looking values

Use placeholder examples (e.g. `YOUR_API_KEY` or `.env.example`) when describing environment variables.
