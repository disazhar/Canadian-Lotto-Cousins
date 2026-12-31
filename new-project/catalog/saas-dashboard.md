# Options: SaaS, dashboard or internal tool

Use this to build the options menu in `/new-project` (Step 3c) and the redesign options in `/audit-project`. Show the options, mark one Recommended, and let the owner mix them.

## Feature menu
- **Must:** sign-in, roles, the core workflow, a list/detail/edit screen for the main data, an audit trail of who changed what.
- **Recommended:** search and filters, CSV export, e-mail notifications, settings, billing if paid.
- **Optional:** teams and invitations, API keys for customers, integrations, dashboards and charts.
- **Later:** single sign-on, usage-based billing, white labelling.

## Stack options
| Option | Good for | Watch out for | Repositories |
|---|---|---|---|
| **A. Next.js + Postgres + an auth library + a component kit** | A product with a public face and many screens | Many moving parts; keep the first version small | vercel/next.js, supabase/supabase, better-auth/better-auth, nextauthjs/next-auth, shadcn-ui/ui |
| **B. Django** | Internal CRUD tools: the admin screen comes free; fast to a working tool | Less modern front end unless you add one | django/django |
| **C. Admin-panel framework** | Dashboards over an existing database or API | React knowledge needed | refinedev/refine |
| **D. API-first: FastAPI (or Hono) + any front end** | Several clients (web, app, partners) | You build the screens separately | fastapi/fastapi, honojs/hono |

## Data and integrations
One relational database. Row-level rules so one customer can never read another's rows. Background jobs for e-mail and exports. Billing provider if paid (`checklists/payments.md`).

## Design directions
1. **Dense and quick:** tables first, keyboard friendly (power users).
2. **Friendly and guided:** wizards and empty-state help (new users).
3. **Report-first:** charts on top, drill-down below.

## Pitfalls
Data leaking across customers; roles checked only in the browser; no audit log; no backup restore test; building every setting before one user has tried it.

## Checklists that apply
security, database-choice, ui-design, production-readiness, payments (if billing)

## Extra questions to ask for this type
- Who uses it every day, and how many people?
- What does it replace (spreadsheet, paper, another tool)?
- Does one customer ever see another customer's data?
- Is it public, or only inside an organisation?

Verified repositories for the names above: see `REPOS.md` (re-run `verify_repos.py` before relying on stars or dates). Hosting plans, prices and free-tier limits change: read the provider's page on the day you decide.
