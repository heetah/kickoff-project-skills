# project-kickoff-skills

> Language: **English** | [繁體中文版](README.zh-TW.md)

A **zero-backend, zero-dependency Project Kickoff Agent Skill** that works across **Claude Code, Codex (GPT), Antigravity (Gemini), Cursor**, and any agent supporting `SKILL.md`. Team leads use their own AI agent to turn project notes and repository context into a validated `kickoff.json` and a multi-file static Kickoff website (`index.html`, `style.css`, `app.js`, `kickoff.json`).

## Instant Install (Just Paste This Repo URL to Your AI Agent)

Copy and send this prompt to **Claude, Codex, Antigravity, or Cursor**:

> Install the `project-kickoff` skill from `https://github.com/heetah/kickoff-project-skills` into my current workspace (or globally) and verify it works.

### Instructions for AI Agents

The skill folder `.agents/skills/project-kickoff/` is **100% self-contained with zero npm dependencies** (requires only Node.js `>= 20`). To install it for the user:

1. Clone this repository to a temporary directory and run the zero-dependency installer (copies `.agents/skills/project-kickoff/` and runs an automatic self-check), then remove the temporary clone:

   **macOS / Linux (bash / zsh):**
   ```bash
   TMP_DIR=$(mktemp -d)
   git clone --depth 1 https://github.com/heetah/kickoff-project-skills.git "$TMP_DIR"
   node "$TMP_DIR/scripts/install-skill.mjs" --target <agent> --project-dir <user-project-dir>
   rm -rf "$TMP_DIR"
   ```

   **Windows (PowerShell):**
   ```powershell
   $tmpDir = Join-Path $env:TEMP "kickoff-project-skills-$(Get-Random)"
   git clone --depth 1 https://github.com/heetah/kickoff-project-skills.git $tmpDir
   node "$tmpDir\scripts\install-skill.mjs" --target <agent> --project-dir <user-project-dir>
   Remove-Item -Recurse -Force $tmpDir
   ```

   Add `--global` to install into the user's machine-wide skills directory instead of the current project. The installer refuses to overwrite non-empty unrelated directories unless `--force` is passed, and always blocks `.git`, `package.json`, and source/repository ancestor paths.

> **Shared repositories tip**: Prefer installing to a single target—especially `--target agents` (`.agents/skills/project-kickoff`, the cross-tool standard path)—rather than `--target all` when committing skills into a shared repository, so teammates do not have to maintain duplicate copies across `.agents/`, `.claude/`, and `.cursor/`.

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
# Scaffold a new kickoff.json (supports --locale en or zh-TW)
node .agents/skills/project-kickoff/scripts/init-kickoff.mjs kickoff/kickoff.json --locale en

# Validate the bilingual examples (zh-TW or en)
node .agents/skills/project-kickoff/scripts/validate-kickoff.mjs .agents/skills/project-kickoff/examples/sample-kickoff.json
node .agents/skills/project-kickoff/scripts/validate-kickoff.mjs .agents/skills/project-kickoff/examples/sample-kickoff.en.json

# Build a multi-file static site, or pass --single-file for one self-contained HTML file
node .agents/skills/project-kickoff/scripts/build-site.mjs .agents/skills/project-kickoff/examples/sample-kickoff.en.json kickoff-site
node .agents/skills/project-kickoff/scripts/build-site.mjs .agents/skills/project-kickoff/examples/sample-kickoff.en.json kickoff-single --single-file

python -m http.server -d kickoff-site 8080
```

Open `http://127.0.0.1:8080` in your browser (or open `kickoff-single/index.html` directly for air-gapped sharing).

- **Bilingual UI & Schema**: Set `meta.locale` to `"en"` or `"zh-TW"` (see [kickoff.schema.json](.agents/skills/project-kickoff/references/kickoff.schema.json) and [schema-guide.md](.agents/skills/project-kickoff/references/schema-guide.md)).
- **Target Repo CI & GitHub Pages**: Copy [kickoff-pages.yml](.agents/skills/project-kickoff/references/kickoff-pages.yml) to `.github/workflows/kickoff-pages.yml` in a target repository to validate PRs and auto-publish to GitHub Pages on `main`.

## Development & Test Suite

For contributors working on this repository:

```bash
npm ci
npm run typecheck
npm test
npm run kickoff:init -- /tmp/demo-kickoff.json
npm run kickoff:validate -- .agents/skills/project-kickoff/examples/sample-kickoff.json
```
