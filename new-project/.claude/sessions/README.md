# Session Digest System

One file per Claude Code session. Written by `/wrap-up` at session end.
Read by Claude at every session start (2 most recent files).

## Why This Exists
Claude has no cross-session memory by default. Session digests give it continuity:
- Avoids re-debating settled decisions
- Picks up in-progress work accurately
- Detects when current direction deviates from prior session
- Captures "what the user said" that shaped key choices

## File Naming
`YYYY-MM-DD-N.md` — N = session number that day (usually 1, sometimes 2 if multiple sessions)

Example: `2026-05-17-1.md`

## Template
When writing a session digest, use this format:

```markdown
---
date: YYYY-MM-DD
session: N
---

## What We Built
- [one bullet per feature/fix/task completed]

## Key Decisions
- Chose [X] over [Y] because: [reason]
- Changed approach: [what changed + why]

## Conversations That Shaped Direction
- User said: "[verbatim quote if it changed something important]"
- Decided to: [action taken as a result]

## Open Questions / Deferred Items
- Still unclear: [unresolved item]
- Deferred: [what + why deferred]

## Files Changed This Session
- [file path] — [one line: what changed]

## Next Session Should Start With
- [most critical thing to pick up first]
```

## Claude Usage Rule (in CLAUDE.md)
At every session start, Claude reads the 2 most recent session files.
If sessions/ is empty → skip.
If current work direction conflicts with a prior decision → flag it to user before proceeding.

## What Goes Here vs Memory
| Session Digest | Memory (feedback_*.md / topic_*.md) |
|---------------|--------------------------------------|
| Time-stamped record of THIS session | Timeless lesson for ALL future sessions |
| What we discussed and decided today | Why something was built the way it was |
| "User said X, we did Y" | "Bug: field Z must be int not float" |
| Auto-replaced by next session's digest | Never expires — stays until wrong |
