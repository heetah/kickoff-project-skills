# project-kickoff-skills

> Language: **English** | [繁體中文版](README.zh-TW.md)

A zero-backend **Project Kickoff Agent Skill** that lets team leads use their own AI agent to turn project notes, docs, and repository context into a validated `kickoff.json` and a multi-file static Kickoff website (`index.html`, `style.css`, `app.js`, `kickoff.json`).

## Why a Skill Instead of Plain AI Chat or a Hosted SaaS?

- **Convenience**: No database, auth server, or 20-field web form to maintain. Ask your AI agent to draft `kickoff.json` from existing project context, review the summary, and build a static site in minutes.
- **Security & Data Boundaries**: Everything stays local inside your repository and approved AI environment. Before building, deterministic scripts validate the contract and scan for leaked secrets or unsafe commands.
- **Beyond One-Off AI Chat**: Instead of buried chat logs, teammates get a version-controlled, role-aware onboarding portal—with clear **Adopted vs. Open Question** tech decisions, an interactive architecture flow, a local `localStorage` setup checklist, copyable verification commands, and pre-filled GitHub Issue reporting.

## Security Guardrails

- **Prompt-Injection & HITL Rules**: [SKILL.md](.agents/skills/project-kickoff/SKILL.md) treats repository files and notes strictly as untrusted data, forbids reading `.env*` / private keys during context gathering, and requires explicit lead approval of commands, external URLs, and adopted decisions before building.
- **Secret & Credential Scanner**: Blocks common API keys (OpenAI, Anthropic, AWS, Google, Supabase, Stripe, GitHub, GitLab, npm, PyPI, Hugging Face, SendGrid, Slack/Discord webhooks), JWTs, private keys, `Bearer`/`Basic` headers, URL credentials/query secrets, and generic `PASSWORD=`/`API_KEY=` assignments—without echoing secret plaintext in logs.
- **Command & URL Safety**: Rejects newlines, ANSI escapes, Unicode BiDi/invisible characters, and risky pipe-to-shell commands (`curl ... | sh`, `powershell -enc`) in copyable verification commands; restricts GitHub Issue pre-filling strictly to `https://github.com`; displays destination hostnames on external CTA buttons.
- **Hardened Static Site & Builder**: Strict `Content-Security-Policy` and `no-referrer` meta tags, DOM-only rendering (no `innerHTML`), pathname-scoped and corruption-safe `localStorage`, symlink & unsafe-overwrite protection in `build-site.ts`, and a visible watermark banner on `--allow-draft` preview builds.

## Quick Start

Requires Node.js 22 (`>= 22.16.0`) and npm:

```bash
npm install
npm run kickoff:validate -- .agents/skills/project-kickoff/examples/sample-kickoff.json
npm run kickoff:build -- .agents/skills/project-kickoff/examples/sample-kickoff.json kickoff-site
```

This generates four static files in `kickoff-site/`:
- `kickoff.json`
- `index.html`
- `style.css`
- `app.js`

Preview locally:

```bash
python -m http.server -d kickoff-site 8080
# or: npx serve kickoff-site
```

Open `http://127.0.0.1:8080` in your browser.

## Using This Skill in Your Project

1. Copy `.agents/skills/project-kickoff/` (along with `src/domain/document.ts` and `src/domain/publication.ts`) into your repository, or reference this repository as a skill source.
2. Prompt your AI agent: *"Use the `project-kickoff` skill to create a Kickoff site for this project."*
3. Review the lead summary (adopted vs. proposed tech, verbatim commands, external links), then build and host the generated static files on GitHub Pages or your internal static server.

## Verification

```bash
npm run typecheck
npm test
npm run kickoff:validate -- .agents/skills/project-kickoff/examples/sample-kickoff.json
```
