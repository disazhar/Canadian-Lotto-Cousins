# Plugins & Skills Catalog

All globally useful Claude Code plugins and skills — install once, use across all projects.
These are battle-tested from 100+ days of production development.

---

## Plugins (install via Claude Code)

Run in any project or global Claude Code session:

| Plugin | Install Command | What It Gives You |
|--------|----------------|-------------------|
| **Superpowers** | `/install-plugin superpowers@claude-plugins-official` | Core skill framework: brainstorming, plan writing, plan execution, debugging, code review, subagent development, TDD, git worktrees |
| **Context7** | `/install-plugin context7-plugin@context7-marketplace` | Live library docs via MCP — never use stale training data for library APIs |
| **Frontend Design** | `/install-plugin frontend-design@claude-plugins-official` | UI/UX patterns, component architecture, design system guidance |
| **Caveman** | `/install-plugin caveman@caveman` | Terse response mode — drops filler, keeps all substance. Saves context, speeds responses |
| **Claude Mem** | `/install-plugin claude-mem@thedotmack` | Semantic search across your project memory files |

Enable them in your USER settings (`~/.claude/settings.json`), after installing. The template's project `.claude/settings.json` does not enable plugins on purpose: a project that enables a plugin you have not installed prints a warning on every start.

Example of the user-level block:
```json
{
  "enabledPlugins": {
    "superpowers@claude-plugins-official": true,
    "context7-plugin@context7-marketplace": true,
    "frontend-design@claude-plugins-official": true,
    "caveman@caveman": true,
    "claude-mem@thedotmack": true
  }
}
```

---

## Skills Reference

### Process Skills (invoke BEFORE doing, never skip)

| Skill | Invoke When | What It Does |
|-------|------------|--------------|
| `superpowers:brainstorming` | Before any new feature/component/design | Explores WHAT to build — intent, requirements, alternatives, design decisions |
| `superpowers:writing-plans` | Have spec or requirements, before touching code | Writes structured implementation plan with phases and tasks |
| `superpowers:executing-plans` | Have a written plan to execute | Executes plan with review checkpoints, deviation handling |
| `superpowers:systematic-debugging` | Any bug, test failure, unexpected behavior | Scientific method: hypothesize → test → eliminate |
| `superpowers:subagent-driven-development` | Independent parallel tasks in current session | Spawns parallel agents, coordinates results |
| `superpowers:requesting-code-review` | After completing file edits, before moving on | Adversarial review — finds bugs, security issues, quality problems |
| `superpowers:receiving-code-review` | When review feedback received | How to process and act on review findings |
| `superpowers:test-driven-development` | Building testable functions or modules | TDD cycle: red → green → refactor |

### GSD Skills (structured project management)

| Skill | Invoke When |
|-------|------------|
| `gsd:new-project` | Starting a brand new project — creates milestone roadmap |
| `gsd:plan-phase` | Planning a specific development phase |
| `gsd:execute-phase` | Executing a planned phase with atomic commits |
| `gsd:verify-work` | After phase complete — goal-backward verification |
| `gsd:debug` | Complex multi-file debugging session |
| `gsd:do` | Quick task without full phase planning |
| `gsd:progress` | Check what's done, what's next |
| `gsd:health` | Audit project health (tests, coverage, tech debt) |
| `gsd:ui-phase` | Frontend-heavy phases — generates UI spec first |
| `gsd:ui-review` | After UI implementation — 6-pillar visual audit |
| `gsd:map-codebase` | Understand unfamiliar codebase — generates analysis docs |
| `gsd:session-report` | End-of-session summary with what shipped |

### Execution Quality Skills

| Skill | Invoke When |
|-------|------------|
| `change-impact` | BEFORE touching anything — maps all affected locations (bundled in the template's `.claude/skills/`) |
| `wrap-up` | After every completed unit of work (bundled in the template's `.claude/skills/`) |
| `pre-mortem` | Before launch or hand-over of a module: lists likely failures, read-only (bundled) |
| `simplify` | After implementation — review for unnecessary complexity |
| `security-review` | Before any auth/payment/data feature ships |
| `new-project` | Starting a fresh project — interactive setup wizard |

### Utility Skills

| Skill | Invoke When |
|-------|------------|
| `graphify` | Want to visualize codebase, data models, or relationships as knowledge graph |
| `codex:rescue` | Claude is stuck or needs second implementation pass |
| `update-config` | Adding hooks, permissions, or automated behaviors to settings.json |
| `fewer-permission-prompts` | After many sessions — build allowlist from history |
| `schedule` | Set up recurring automated agent tasks |
| `loop` | Run a prompt or slash command on a recurring interval |
| `claude-api` | Building with Anthropic SDK — handles caching, tool use, model selection |
| `caveman` | Switch to terse mode for faster, denser responses |
| `init` | Project initialization (separate from new-project) |
| `review` | Quick code review |

### Navigation Skills

| Skill | Invoke When |
|-------|------------|
| `claude-mem:smart-search` | Search memory semantically |
| `claude-mem:timeline-report` | Get project timeline from memory |
| `context7-plugin:docs` | Fetch live library documentation |
| `frontend-design:frontend-design` | Get design system guidance |

---

## MCPs (Model Context Protocol Servers)

### Global (install once, works everywhere)
```json
"sequential-thinking": {
  "type": "stdio",
  "command": "npx",
  "args": ["-y", "@modelcontextprotocol/server-sequential-thinking"]
}
```
Adds multi-step reasoning capability. Useful for complex architectural decisions.

### Per-Project (add to .mcp.json as needed; copy-ready JSON is in `.claude/context/mcp-examples.md`)

| MCP | When to Add | Setup |
|-----|------------|-------|
| **Supabase** | Using Supabase as DB | `{"type":"http","url":"https://mcp.supabase.com/mcp?project_ref=YOUR_REF"}` |
| **Postgres** | Direct Postgres access | `npx @modelcontextprotocol/server-postgres "CONNECTION_STRING"` |
| **n8n** | Using n8n automation | `npx n8n-mcp` with N8N_API_URL + N8N_API_KEY |
| **Firebase** | Using Firebase | `npx @gannonh/firebase-mcp` with service account |
| **GitHub** | GitHub API access | `npx @modelcontextprotocol/server-github` with GITHUB_TOKEN |
| **Stripe** | Stripe payment debugging | `npx @stripe/agent-toolkit` with STRIPE_API_KEY |
| **graphify** | Knowledge graph visualization | `python -m graphify.serve OUTPUT_PATH` |

---

## Workflow: Starting a New Session

Every session, this is the natural order:
1. Claude reads CLAUDE.md (automatic)
2. Claude reads 2 most recent `.claude/sessions/*.md` files
3. User describes task
4. Claude checks: is there a relevant skill? → invokes it
5. Work happens following skill's protocol
6. At end: `/wrap-up` → session digest written → memory updated

---

## Recommended Global `~/.claude/settings.json`
```json
{
  "enabledPlugins": {
    "superpowers@claude-plugins-official": true,
    "context7-plugin@context7-marketplace": true,
    "frontend-design@claude-plugins-official": true,
    "caveman@caveman": true,
    "claude-mem@thedotmack": true
  },
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "python3 -c \"import sys,json; d=json.load(sys.stdin); f=d.get('tool_input',{}).get('file_path',''); ext=f.rsplit('.',1)[-1].lower() if '.' in f else ''; r={'hookSpecificOutput':{'hookEventName':'PostToolUse','additionalContext':'[REVIEW BOOKMARK] Edits made to: '+f+'. Run superpowers:requesting-code-review when ALL edits to this file are done.'}}; print(json.dumps(r)) if ext in ('py','js','ts','tsx','jsx','sh') else None\""
          }
        ]
      }
    ]
  }
}
```
