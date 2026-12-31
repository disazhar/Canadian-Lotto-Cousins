# New Project Setup Guide

## Prerequisites (one-time global installs)
See `PLUGINS.md` for full list. Minimum required:
- Claude Code CLI installed
- Superpowers plugin: `/install-plugin superpowers@claude-plugins-official`
- Context7 plugin: `/install-plugin context7-plugin@context7-marketplace`
- Caveman plugin: `/install-plugin caveman@caveman`
- Claude Mem plugin: `/install-plugin claude-mem@thedotmack`

## Quickstart (automated — recommended)
1. Copy this template folder into your new project root
2. Open Claude Code in the project folder
3. Type `/new-project` → skill asks questions → fills everything automatically
4. Done. Skip the manual steps below.

---

## Manual Setup (if not using /new-project skill)

### Step 1 — Copy and rename placeholders
Find-replace across all files:
- `[[PROJECT_NAME]]` → your project name (e.g., "ShopRush")
- `[[DOMAIN]]` → domain type (e.g., "ecommerce", "saas-dashboard", "fintech")
- `[[TECH_STACK]]` → your stack (e.g., "Next.js 14 + FastAPI + Postgres")
- `[[DEPLOYMENT_TARGET]]` → where it runs (e.g., "Vercel + Railway", "VPS + Docker")

### Step 2 — Configure MCP servers
Edit `.mcp.json`:
- Add your database MCP (Supabase, Postgres, etc.)
- Add any automation MCP (n8n, etc.)
- `.mcp.json` ships with one server and must stay valid JSON (no comments). Optional servers (graphify, Supabase, n8n, Postgres, Firebase) are in `.claude/context/mcp-examples.md`: copy one in and fill its placeholders only when needed.

### Step 3 — Fill context files
Priority order (most important first):
1. `context/project_brain.md` — vision, output contracts, success metrics
2. `AI_BRAIN.md` — domain rules, constraints, anti-patterns
3. `.claude/context/architecture.md` — data flow, API endpoints, DB tables
4. `.claude/context/stack.md` — exact framework versions
5. `.claude/context/deployment.md` — deploy commands, rollback procedure
6. `.claude/rules/backend.md` — code style for your language
7. `.claude/rules/frontend.md` — component patterns for your framework

### Step 3b — Keep the checklists that apply
`checklists/` holds security, payments, database-choice, ui-design, seo-sharing and production-readiness lists. Delete the ones that do not apply and list the rest in `context/project_brain.md`. The project skills `change-impact`, `wrap-up` and `pre-mortem` are already in `.claude/skills/`.

### Step 4 — Add optional context files
Copy from `.claude/context/brand.md` template if you have brand voice requirements.
Create per-domain files as needed: `payments.md`, `auth.md`, `ai-integration.md`.

### Step 5 — Create .env
```bash
cp .env.example .env
# Fill in all values — never commit .env
```

### Step 6 — First commit
```bash
git init
git add CLAUDE.md .claude/ .claudeignore .mcp.json context/ .env.example PLUGINS.md
git commit -m "chore: project scaffold from claude-code template"
```

### Step 7 — Verify Claude reads it
Start a new Claude Code session. First message: "summarize the project context".
Claude should describe your project accurately from the filled-in files.

### Step 8 — Create phase roadmap
Once context is loaded, run `/gsd:new-project` to create a milestone-based roadmap.

### Step 9 — Start building
Every session follows the 6-phase workflow in `CLAUDE.md`:
RESEARCH → PLAN → VERIFY → EXECUTE → TEST → WRAP-UP

---

## What Each File Does

| File | Purpose | Update when |
|------|---------|-------------|
| `CLAUDE.md` | AI behavior core — session workflow, gates, discipline rules | Adding new workflow rules |
| `AI_BRAIN.md` | Domain knowledge — constraints, anti-patterns, guardrails | Domain rules change |
| `.mcp.json` | MCP server config | Adding new MCP integrations |
| `.claudeignore` | Files Claude should not read | Adding sensitive/large files |
| `.claude/settings.json` | Hooks + permissions + plugins | Adding automations |
| `.claude/context/architecture.md` | System blueprint, data flow | Adding endpoints/services |
| `.claude/context/deployment.md` | Deploy procedure | Infrastructure changes |
| `.claude/context/database.md` | DB schema reference | Schema changes |
| `.claude/context/stack.md` | Tech stack versions | Dependency updates |
| `.claude/context/brand.md` | Brand voice, tone, style | Brand guidelines update |
| `.claude/context/dependency-registry.md` | Cross-file change tracking | After impactful changes |
| `.claude/rules/backend.md` | Backend code conventions | Style decisions |
| `.claude/rules/frontend.md` | Frontend component patterns | Framework upgrades |
| `context/project_brain.md` | Vision, contracts, metrics | Milestones, new features |
| `memory/MEMORY.md` | Memory index (auto-managed) | Auto via /wrap-up |
| `.claude/sessions/` | Session digests (auto-managed) | Auto via /wrap-up |
