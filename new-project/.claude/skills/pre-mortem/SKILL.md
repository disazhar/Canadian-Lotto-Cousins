---
name: pre-mortem
description: Use on a module or folder after major work, or before handing it over or launching it. Imagines it caused a production incident three months from now and lists the most likely causes, checked against the real code. Read-only: changes nothing.
---

# Pre-mortem

Argument: a path (file or folder). If none is given, ask for one.

## Steps
1. Read the code at the path, plus what it calls and what calls it (one level each way).
2. Imagine: "three months after launch this caused an incident." List the 5-8 most likely causes. Think across these areas, and skip the ones that do not apply:
   - data: wrong, lost, duplicated, stale, or out-of-order data;
   - concurrency: two users or two requests at once; retries; double clicks;
   - outside services: slow, down, returns an error, or sends the same event twice;
   - input: empty, huge, strange characters, wrong type;
   - security: access to another user's data, leaked secret, missing check;
   - money: wrong amount, double charge, grant without payment;
   - operations: deploy with no rollback, no backup, no log to explain a failure;
   - scale: works for 10 users, breaks at 10,000.
3. For each cause give: **Likelihood** (low/medium/high), **Impact** (low/medium/high), **Evidence** (`file:line` where it is handled, or "not handled"), and the **cheapest fix**.
4. Rank by likelihood x impact. End with the top 3 to fix before shipping.

## Never
- Edit any file.
- Invent a risk the code cannot have. If you are unsure, say "unsure" and name what to check.
