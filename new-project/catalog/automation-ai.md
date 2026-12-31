# Options: Automation, data pipeline or AI-powered tool

Use this to build the options menu in `/new-project` (Step 3c) and the redesign options in `/audit-project`. Show the options, mark one Recommended, and let the owner mix them.

## Feature menu
- **Must:** a clear trigger, a clear result, a log of every run, a way to stop it, a failure alert.
- **Recommended:** retries with limits, one run at a time per job, a dry-run mode, a small status page.
- **Optional:** schedules, approvals by a human before the final step, usage and cost tracking.
- **Later:** many users, queues, dashboards.

## Stack options
| Option | Good for | Watch out for | Repositories |
|---|---|---|---|
| **A. Visual workflow tool** | Connecting services quickly | Read the licence (shows NOASSERTION); secrets live in the tool | n8n-io/n8n |
| **B. Scripts + a scheduler** (Python or Node) | Full control, simple to version | You add logging, retries and alerts | none |
| **C. App that calls an AI model** | Writing, summarising, answering | Cost, wrong answers, prompt injection | none |
| **D. Browser automation and tests** | Checking your own sites | Never automate sites you do not own or that forbid it | microsoft/playwright |

## AI-specific rules
Keep the API key on the server only. Set a cost limit per request and per user per day. Never put untrusted text (web pages, user messages) in a prompt as if it were an instruction. Do not log full prompts that hold personal data. Keep a human approval step before anything is sent or deleted. Have a fallback when the model call fails.

## Pitfalls
A retry that does a thing twice (give every action an idempotency key); runaway cost; secrets in the workflow export; no alert when a job silently stops; no backup of the workflows.

## Checklists that apply
security, production-readiness, database-choice (if storing results)

## Extra questions to ask for this type
- What starts it, and what must it produce?
- How often does it run, and how long may it take?
- What is the worst thing it could do wrongly (send, delete, spend)?
- Where do the secrets live?

Verified repositories for the names above: see `REPOS.md` (re-run `verify_repos.py` before relying on stars or dates). Hosting plans, prices and free-tier limits change: read the provider's page on the day you decide.
