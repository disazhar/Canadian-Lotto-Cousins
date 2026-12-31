# Checklists

Reusable, checkable lists. `/new-project` copies the ones that fit the project. A later `/audit-project` runs them against an existing project.

## Files
| File | Prefix | Use for |
|---|---|---|
| `security.md` | SEC | every project; run before each launch |
| `payments.md` | PAY | anything that takes money |
| `database-choice.md` | DB | choosing or auditing the data layer |
| `ui-design.md` | UI | any screen people look at |
| `seo-sharing.md` | SEO | public websites and shops |
| `production-readiness.md` | OPS | speed, scale, reliability, backups |

## Item format
`ID (severity) [applies] What must be true. Verify: how to check it.`
- **Severity:** H = fix before launch, M = fix soon, L = nice to have.
- **Applies:** `all`, `web`, `api`, `db`, `auth`, `payments`, `mobile`, `static`, `ai`. Mark an item N/A (with a reason) when it does not apply.

## How to run one
For each item write PASS, FAIL or N/A, plus the evidence (command output, file and line, or what you saw). An item without evidence is "not checked", never PASS. Report FAIL items first, highest severity first. Change nothing without the owner's approval.

## Where these came from
The owner's saved research (Instagram posts of 2026-12-30: database reels, the security prompt, UI tools, 32 build prompts, SEO basics, a 7-role agent pack) plus lessons from a real shop and app. Keep them current: when a bug or an incident teaches something, add an item.
