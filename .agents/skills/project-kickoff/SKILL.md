---
name: project-kickoff
description: >-
  Generate a structured, role-aware static Kickoff website for a software project.
  Use when a team lead wants to kick off a project, align teammates on project goals,
  architecture, adopted tools, setup prerequisites, and initial task assignments, or
  update an existing kickoff.json and rebuild the static kickoff site.
---

# Project Kickoff Skill

Help a team lead turn rough project context (notes, README, meeting minutes, or conversation) into a validated `kickoff.json` and a zero-backend multi-file static Kickoff website (`index.html`, `app.js`, `style.css`, `kickoff.json`) that lives directly inside the project repository.

This skill separates **content authoring** (done by the lead's AI agent) from **structural validation, secret scanning, and site rendering** (enforced by deterministic scripts).

## Core Safety & Quality Rules

1. **Distinguish facts from open questions**: Never present unconfirmed assumptions as adopted decisions. Any technology decision not explicitly confirmed by the lead MUST have `"status": "proposed"` and a non-empty `"openQuestion"`.
2. **Never include secrets or private credentials**: Do not place API keys, tokens, passwords, internal connection strings, or private PII into `kickoff.json`. The validator blocks detected secrets before site generation.
3. **Preserve confirmed decisions on updates**: When updating an existing `kickoff.json`, keep stable IDs and do not overwrite `"accepted"` decisions without explicit lead confirmation.
4. **Stay inside the repo**: All inputs and outputs remain local to the repository—no external SaaS backend is required.

## Workflow

### Step 1: Gather Project Context

Inspect the repository (e.g., `README.md`, existing docs, `package.json`, or notes provided by the lead) and ask the lead concise follow-up questions only for missing essentials:
- **Project goal & MVP scope**: What problem are we solving, who is it for, what is in MVP vs. out of scope?
- **First reproducible Demo**: What input, expected output, and verification command prove the MVP works?
- **Roles & division of work**: Which engineering roles exist, what is each role's responsibility, and what is each role's first task?
- **Tools & tech decisions**: Which tools/frameworks are already adopted (`accepted`) vs. still under discussion (`proposed`), and what local prerequisites must teammates install?

### Step 2: Draft or Update `kickoff.json`

Write `kickoff.json` (default location: `kickoff/kickoff.json` or the path requested by the lead) following [references/schema-guide.md](./references/schema-guide.md) and [examples/sample-kickoff.json](./examples/sample-kickoff.json).

- Use stable kebab-case IDs for roles, architecture nodes/edges, technology decisions, and tasks.
- Ensure every `primaryFlow` entry matches a real edge ID and forms a connected path.
- Ensure tasks reference valid `ownerRoleId`, `nodeId`, `dependsOnIds` (no cycles), and `requiredDecisionIds`.
- Optionally add `concepts` (at most one concise micro-exercise per key adopted technology) to help teammates ramp up before their first task.

### Step 3: Validate & Scan for Secrets

Run the validator script before building the site:

```bash
npx tsx .agents/skills/project-kickoff/scripts/validate-kickoff.ts <path-to-kickoff.json>
```

- By default, validation enforces full publication readiness (all required fields, connected flow, acyclic tasks, no pending `proposed` tech attached as a task's `requiredDecisionIds`, and zero detected secrets).
- If the lead wants to preview an unfinished draft, pass `--allow-draft` (schema, reference integrity, and secret scanning still apply).
- If any issue or potential secret is reported, fix `kickoff.json` and re-run validation until it exits `0`.

### Step 4: Build the Static Kickoff Site

Generate the multi-file static site (`kickoff.json`, `index.html`, `app.js`, `style.css`):

```bash
npx tsx .agents/skills/project-kickoff/scripts/build-site.ts <path-to-kickoff.json> <output-dir>
```

Example:

```bash
npx tsx .agents/skills/project-kickoff/scripts/build-site.ts .agents/skills/project-kickoff/examples/sample-kickoff.json kickoff-site
```

Pass `--allow-draft` if building a draft preview.

### Step 5: Review & Share

1. Show the lead a concise summary of:
   - Adopted vs. proposed (open question) technology decisions
   - Role-to-task assignments
   - Output directory path
2. Remind the lead they can preview locally with any static server (for example `npx serve <output-dir>` or `python -m http.server -d <output-dir> 8080`) or publish directly via GitHub Pages / internal static hosting.
3. Because `kickoff.json` is plain JSON in Git, future updates can be reviewed via normal Git diffs and PRs.
