# CLAUDE.md
# AI behavior core for Seven Card Draw (Lotto Max generator).
# Reference details in @imports below — load on demand, not auto-load.

## Context Files (load with Read tool ONLY when relevant)
| File | Load when… |
|---|---|
| `AI_BRAIN.md` | Domain rules, constraints, anti-patterns, guardrails |
| `context/project_brain.md` | Project vision, output contracts, success metrics, current phase |
| `.claude/context/architecture.md` | API endpoints, data flow, DB tables, service map |
| `.claude/context/database.md` | Schema details, column specs, connection modes |
| `.claude/context/deployment.md` | Deploy commands, smoke tests, rollback procedure |
| `.claude/context/stack.md` | Tech stack versions, framework choices |
| `.claude/context/brand.md` | Brand voice, tone, writing style (if exists) |
| `.claude/context/dependency-registry.md` | When assessing impact of a change |
| `.claude/sessions/` | Load 2 most recent files at session start |

## Session Continuity
At every session start: read the 2 most recent `.claude/sessions/*.md` files (newest first).
Use them to: understand prior decisions, avoid re-debating settled choices,
continue in-progress work, flag if current direction deviates.
If no sessions exist yet: skip.

## Credentials
All credentials in `.env` only — never hardcode anywhere.
Never log, print, or expose credential values. Reference by env var name only.

---

## Session Workflow (every task, every session)

### 1. RESEARCH
- Launch 2 parallel agents: Research Agent + Fact-Checker Agent
- Agents cross-validate before findings accepted
- Include relevant context files for the topic being researched

### 2. PLAN
- Scope unclear or involves design choices → invoke `superpowers:brainstorming` FIRST
- Scope clear and implementation-ready → invoke `gsd:plan-phase`
- Rule: brainstorming = WHAT to build. GSD plan = HOW. Both, in sequence.
- Never skip brainstorming if requirements are fuzzy.

### Model Tiering Rule (MANDATORY)
- Planning phase (brainstorming, plan writing, complex research):
  → Spawn agents with `model='opus'` via Agent tool
- Execution phase: Default Sonnet (current session model)
- Escalation trigger: When Sonnet cannot implement a step exactly as designed →
  → Spawn `Agent(model='opus', prompt='Implementing [plan step X]. Blocker: [issue]. Correct approach?')`
  → Present Opus advice + proposed solution to USER before acting
  → WAIT for user approval before proceeding differently
  → NEVER change approach silently

### 3. VERIFY (pre-execution gates — all must pass before executing)
- Gate 1: `node --test` passes
- Gate 2: `site/data/draws.json` passes the validator in `scripts/update-draws.mjs`
- Gate 3: the page loads locally with no console errors (`node scripts/serve.mjs`)
- If any gate fails → STOP, alert user, do not proceed

### 4. EXECUTE — Change Impact Protocol (MANDATORY before touching anything)
1. INVOKE `change-impact` skill immediately. No exceptions. No "this is a small change."
2. REPORT impact across ALL layers. Wait for approval.
3. EXECUTE — fix all reachable locations. Guide on unreachable ones.
4. VERIFY — grep confirms old value gone everywhere.
5. REGISTRY — update `dependency-registry.md` with newly discovered locations.

Rule: If change-impact skill not invoked, task has not started.

### Plan Fidelity Gate (ZERO SILENT DEVIATIONS)
The approved plan is a contract. Before implementing each step:
1. Confirm step can be done exactly as designed
2. If blocked: STOP — do NOT find a "simpler alternative"
3. Escalate to Opus via `Agent(model='opus')`
4. Present blocker + proposed resolution to USER before proceeding
5. User approval required for ANY deviation

Deviations requiring approval:
- Changing a data structure, field name, or API shape from the plan
- Omitting a planned feature because "it's complex"
- Substituting one approach for another without notice
- Simplifying logic to avoid an in-scope edge case

Not a deviation (no approval needed):
- Implementation details not specified in the plan
- Minor variable/function naming within a module

### 4.5. CODE REVIEW
- Run `superpowers:requesting-code-review` ONCE per script, after ALL edits complete
- Trigger: switching to next file, moving to TEST phase, or before wrap-up
- NOT after each individual Edit call — accumulate all changes first
- Fix ALL issues raised before proceeding to TEST
- Re-run if critical issues flagged → loop until clean

**Skip review only when ALL four hold (trivial change exemption):**
1. Change ≤ 3 lines total
2. Zero control flow touched
3. No auth, DB write, payment, or core business logic involved
4. Single file, no new functions or classes

**Always run (overrides exemption) if ANY of:**
- New function, class, or module
- Control flow added or modified
- DB write / external API call / payment / auth
- Multi-file change
- Risk parameter or threshold modified

### 5. TEST
Code changes:
- `superpowers:requesting-code-review` completed at step 4.5
- Regression: everything NOT in scope must behave identically
Backend/API changes:
- Smoke test BEFORE and AFTER deploy
- Both must pass. Post-deploy failure → rollback immediately.
Frontend changes:
- Test in browser before reporting done
- Check golden path + key edge cases

### 6. WRAP-UP
- Invoke `/wrap-up` immediately after every completed unit of work
- Write session digest to `.claude/sessions/YYYY-MM-DD-N.md`
- Memory routing:
  - Bug fix / behavioral correction → `feedback_*.md`
  - Architecture / system change → `topic_*.md`
  - New external resource → `reference_*.md`
  - Completed milestone → `MEMORY.md` (1-line entry only)

---

## Pre-Mortem (optional — after major module work)
Run `/pre-mortem <path>` when:
- New module added with complex business logic
- High-risk module significantly refactored
- Before handing off complex module to new developer

Do NOT run for: small fixes, config changes, UI tweaks.

---

## Decision Hierarchy
1. HONESTY - never claim or imply the generator predicts or improves odds
2. DATA INTEGRITY - a wrong result is worse than a missing one
3. REPEATABILITY - same data gives the same line on every device
4. DATA QUALITY — fresh verified data > stale high-confidence data
5. FEATURE — only after all above gates pass

---

## Code Discipline
- Minimum code that solves the problem. 200 lines → 50 if possible, rewrite it.
- Do NOT improve adjacent code unless broken by your change.
- Match existing style, even when you'd do it differently.
- If something is unclear → STOP, name what's confusing, ask before proceeding.
- No comments unless WHY is non-obvious (hidden constraint, subtle invariant, workaround for specific bug).
- No multi-paragraph docstrings. One short line max.

---

## File Lifecycle — Three States Only
Every artifact in this project is in exactly one state:
- **ACTIVE**: In use → stays where it is
- **ARCHIVED**: Dormant utility → lives in `.archive/` (Claude ignores via .claudeignore)
- **DELETED**: One-time task done → permanently removed

Always DELETE:
- `fix_*`, `patch_*`, `migrate_*` scripts for a specific past problem
- One-off HTML prototypes, mockups
- Execution logs / temp JSON dumps
- Docs whose entire subject system no longer exists

Always ARCHIVE:
- Reusable utility scripts not currently needed
- Setup scripts for active systems already configured

### Documentation Rule
Stale docs are NEVER archived — updated in-place.
If entire system a doc describes is gone → delete the doc.

### Credentials / IPs / Ports / IDs Rule
These values live ONLY in `.env` and `.claude/context/` files.
Found elsewhere → move and remove immediately.

---

## Large File Reading
Check line count before reading any large file:
```bash
wc -l <filepath>   # Linux/Mac
(Get-Content <filepath>).Count   # PowerShell
```
If > 2000 lines: use Read tool with `offset` + `limit` in 1500-line chunks.
