---
name: change-impact
description: Use BEFORE changing any value, constant, price, function signature, field, endpoint, database column, environment variable, or wording that may exist in more than one place. Finds every affected location across all layers, reports it, waits for approval, then proves the old value is gone.
---

# Change impact

Purpose: stop "fixed in one place, broken in another".

## Steps

1. **State the change in one line:** `OLD -> NEW` (what it is and where it lives now).
2. **Read `.claude/context/dependency-registry.md` first.** It lists places found before.
3. **Search every layer.** Grep the exact old value and its variants (snake_case, camelCase, UPPER_CASE, quoted and unquoted):
   - code: every caller and every handler;
   - config: `.env.example`, deploy config, CI, cron and backup scripts;
   - database: schema, migrations, seed data, and rows already stored;
   - API contract: both sides (frontend and backend) and the docs;
   - user-facing text, tests and fixtures;
   - context files: `AI_BRAIN.md`, `.claude/context/*`;
   - generated or copied files: find the SOURCE of a build output, never edit only the copy;
   - outside systems: dashboards, third-party settings, webhook URLs (cannot be grepped: list them).
4. **Report** in a table: `Location | What is there | Can I change it? | Action`. List the places you cannot reach and tell the user exactly what to do there.
   - Small change (one file, nothing shared): one line is enough. Still run the grep.
5. **Wait for approval** when more than one location is affected, or when auth, payment or data is touched. If the user already approved this exact change and the report shows nothing new, continue.
6. **Execute** every reachable location. Do not "improve" nearby code.
7. **Verify:** grep the old value again (skip `.archive`, `node_modules`, build output). Zero hits, except intentional ones such as a changelog. Run the relevant test or smoke check.
8. **Registry:** add each newly found location to `.claude/context/dependency-registry.md` as `VALUE -> file:line - purpose`.

## Never
- Skip step 3 because the change "looks small".
- Report "done" without step 7.
- Put a secret value in the report or the registry: use the variable name.
