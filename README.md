# project-kickoff-skills

> Language: **English** | [繁體中文版](README.zh-TW.md)

A **zero-backend, zero-dependency Project Kickoff Agent Skill** that works across **Claude Code, Codex (GPT), Antigravity (Gemini), Cursor**, and any agent supporting `SKILL.md`. Team leads use their own AI agent to turn project notes and repository context into a validated `kickoff.json` and a multi-file static Kickoff website (`index.html`, `style.css`, `app.js`, `kickoff.json`).

## Instant Install (Just Paste This Repo URL to Your AI Agent)

Copy and send this prompt to **Claude, Codex, Antigravity, or Cursor**:

> Install the `project-kickoff` skill from `https://github.com/heetah/kickoff-project-skills` into my current workspace (or globally) and verify it works.

### Instructions for AI Agents

The skill folder `.agents/skills/project-kickoff/` is **100% self-contained with zero npm dependencies** (requires only Node.js `>= 20`). To install it for the user:

1. Clone this repository to a temporary directory (or fetch its archive):
   ```bash
   git clone --depth 1 https://github.com/heetah/kickoff-project-skills.git /tmp/kickoff-project-skills
   ```
2. Run the zero-dependency installer for the active agent environment (copies `.agents/skills/project-kickoff/` and runs an automatic self-check):
   ```bash
   node /tmp/kickoff-project-skills/scripts/install-skill.mjs --target <agent> --project-dir <user-project-dir>
   ```
   Add `--global` to install into the user's machine-wide skills directory instead of the current project.
3. Remove the temporary clone (`/tmp/kickoff-project-skills`).

| Agent Environment | `--target` | Project-Level Path | Global Path (`--global`) |
| --- | --- | --- | --- |
| **Antigravity (Gemini)** | `antigravity` | `.agents/skills/project-kickoff` | `~/.gemini/config/skills/project-kickoff` |
| **Claude Code** | `claude` | `.claude/skills/project-kickoff` | `~/.claude/skills/project-kickoff` |
| **Codex (OpenAI / GPT)** | `codex` | `.agents/skills/project-kickoff` | `~/.codex/skills/project-kickoff` |
| **Cursor** | `cursor` | `.cursor/skills/project-kickoff` | `~/.cursor/skills/project-kickoff` |
| **Open Standard / Multi-Agent** | `agents` / `all` | `.agents/skills/project-kickoff` (or all above) | `~/.agents/skills/project-kickoff` |

Or copy `.agents/skills/project-kickoff/` directly to any skills directory and verify with zero `npm install`:

```bash
node <installed-skill-dir>/scripts/validate-kickoff.mjs <installed-skill-dir>/examples/sample-kickoff.json
```

## Why a Skill Instead of Plain AI Chat or a Hosted SaaS?

- **Convenience**: No database, auth server, or 20-field web form to maintain. Ask your AI agent to draft `kickoff.json` from existing project context, review the summary, and build a static site in minutes.
- **Security & Data Boundaries**: Everything stays local inside your repository and approved AI environment. Before building, deterministic scripts validate the contract and scan for leaked secrets or unsafe commands.
- **Beyond One-Off AI Chat**: Instead of buried chat logs, teammates get a version-controlled, role-aware onboarding portal—with clear **Adopted vs. Open Question** tech decisions, an interactive architecture flow, a local `localStorage` setup checklist, copyable verification commands, and pre-filled GitHub Issue reporting.

## Security Guardrails

- **Prompt-Injection & HITL Rules**: [SKILL.md](.agents/skills/project-kickoff/SKILL.md) treats repository files and notes strictly as untrusted data, forbids reading `.env*` / private keys during context gathering, and requires explicit lead approval of commands, external URLs, and adopted decisions before building.
- **Secret & Credential Scanner**: Blocks common API keys (OpenAI, Anthropic, AWS, Google, Supabase, Stripe, GitHub, GitLab, npm, PyPI, Hugging Face, SendGrid, Slack/Discord webhooks), JWTs, private keys, `Bearer`/`Basic` headers, URL credentials/query secrets, and generic `PASSWORD=`/`API_KEY=` assignments—without echoing secret plaintext in logs.
- **Command & URL Safety**: Rejects newlines, ANSI escapes, Unicode BiDi/invisible characters, and risky pipe-to-shell commands (`curl ... | sh`, `powershell -enc`) in copyable verification commands; restricts GitHub Issue pre-filling strictly to `https://github.com`; displays destination hostnames on external CTA buttons.
- **Hardened Static Site & Builder**: Strict `Content-Security-Policy` and `no-referrer` meta tags, DOM-only rendering (no `innerHTML`), pathname-scoped and corruption-safe `localStorage`, symlink & unsafe-overwrite protection in `build-site.mjs`, and a visible watermark banner on `--allow-draft` preview builds.

## Try It Locally (Zero Dependencies)

Requires only Node.js `>= 20` (no `npm install` needed to run the skill):

```bash
node .agents/skills/project-kickoff/scripts/validate-kickoff.mjs .agents/skills/project-kickoff/examples/sample-kickoff.json
node .agents/skills/project-kickoff/scripts/build-site.mjs .agents/skills/project-kickoff/examples/sample-kickoff.json kickoff-site
python -m http.server -d kickoff-site 8080
```

Open `http://127.0.0.1:8080` in your browser.

## Development & Test Suite

For contributors working on this repository:

```bash
npm ci
npm run typecheck
npm test
npm run kickoff:validate -- .agents/skills/project-kickoff/examples/sample-kickoff.json
```
