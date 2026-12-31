---
name: wrap-up
description: Use after every completed unit of work and when a session ends. Writes a short session digest to .claude/sessions/ and routes lasting lessons into the project's memory folder.
---

# Wrap-up

## 1. Write the digest
File: `.claude/sessions/YYYY-MM-DD-N.md` (today's date from `date +%F`; N = 1, 2, ... for that day). Keep it under 40 lines:

```
# Session YYYY-MM-DD-N: <one-line title>
## Done
- <what changed, with file paths>
## Decisions (do not re-debate)
- <decision> - <why>
## Verified
- <what was actually run or checked, and the result>
## Not verified / open
- <what was not tested, and what is waiting on the user>
## Next
- <the first thing to do next session>
## Gotchas
- <anything a fresh session would trip over>
```

Be honest in "Verified" and "Not verified". A digest that overstates is worse than none.

## 2. Route lasting lessons to `memory/`
| What happened | File |
|---|---|
| Bug fixed, or the user corrected your behaviour | `memory/feedback_<topic>.md` |
| Architecture or system change | `memory/topic_<topic>.md` |
| New outside resource (dashboard, doc, account) | `memory/reference_<topic>.md` |
| Milestone completed | one line in `memory/MEMORY.md` |

Each file: a short title, the fact, **Why**, **How to apply**. Update an existing file instead of making a duplicate. Add or refresh the one-line pointer in `memory/MEMORY.md`.

## 3. Rules
- No secrets, tokens, passwords, or personal or patient data in either place. Use variable names.
- Do not copy what the code or git history already shows.
- Do not archive stale docs: update them in place (see CLAUDE.md, File Lifecycle).
- End by telling the user the digest path and the open items.
