# Tech Stack — [[PROJECT_NAME]]

## Core Stack

| Layer | Technology | Version | Notes |
|-------|-----------|---------|-------|
| Frontend | [[e.g., Next.js]] | [[e.g., 14.2.x]] | [[e.g., App Router, TypeScript]] |
| Backend | [[e.g., FastAPI]] | [[e.g., 0.111.x]] | [[e.g., Python 3.11, async]] |
| Database | [[e.g., PostgreSQL]] | [[e.g., 16.x]] | [[e.g., hosted on Supabase]] |
| Cache | [[e.g., Redis / none]] | [[version]] | [[use case]] |
| Auth | [[e.g., NextAuth.js / Supabase Auth]] | [[version]] | [[strategy]] |
| Payments | [[e.g., Stripe / none]] | [[SDK version]] | [[use case]] |
| Email | [[e.g., SendGrid / Resend / none]] | [[SDK version]] | [[use case]] |
| File Storage | [[e.g., S3 / Supabase Storage / none]] | — | [[use case]] |

## Frontend Dependencies (key ones)
```
[[framework]] [[version]]
[[state-management]] [[version]] — [[why chosen]]
[[ui-library]] [[version]] — [[why chosen]]
[[data-fetching]] [[version]] — [[why chosen]]
[[forms]] [[version]] — [[why chosen]]
```

## Backend Dependencies (key ones)
```
[[framework]] [[version]]
[[orm/db-driver]] [[version]] — [[why chosen]]
[[auth-library]] [[version]] — [[why chosen]]
[[task-queue]] [[version]] — [[why chosen]]
```

## Development Tools
| Tool | Purpose |
|------|---------|
| [[e.g., ESLint + Prettier]] | Code formatting |
| [[e.g., pytest / Jest]] | Testing |
| [[e.g., Docker Compose]] | Local dev environment |
| [[e.g., Alembic / Prisma]] | DB migrations |

## Package Manager
- Frontend: `[[npm / pnpm / yarn]]`
- Backend: `[[pip / poetry / uv]]`

## Node / Python Version
- Node: `[[e.g., 20.x LTS]]` (set in `.nvmrc` or `package.json engines`)
- Python: `[[e.g., 3.11.x]]` (set in `.python-version` or `pyproject.toml`)

## Version Pinning Policy
- Production dependencies: pin to exact version (`==` / exact in package.json)
- Dev dependencies: allow minor updates (`^`)
- Security patches: apply within 7 days of disclosure

---

*Update this file when: upgrading major dependencies, adding new libraries, changing infra.*
