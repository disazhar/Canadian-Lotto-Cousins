# Options catalogue by project type

When the owner starts or redesigns a project, pick the matching file, show its options, mark one as Recommended, and let the owner choose or mix. Never present a single answer.

| Project type | File |
|---|---|
| Shop that sells products | `ecommerce.md` |
| Courses, notes, question banks, mentoring | `education.md` |
| Appointments and bookings | `booking-clinic.md` |
| SaaS, dashboard, internal tool | `saas-dashboard.md` |
| Blog, marketing site, documentation, portfolio | `content-site.md` |
| Android / iOS app | `mobile-app.md` |
| Automation, pipeline, AI tool | `automation-ai.md` |

A project can be several types (for example education + mobile app): combine the files.

Also in this folder:
- `repos.json`: the list of repositories the catalogue knows about, with a one-line purpose.
- `verify_repos.py`: re-checks them on GitHub (exists, archived, last push, licence, stars) and writes `REPOS.md`. Run it before relying on a repository. It keeps its last good answer when GitHub rate-limits.
- `REPOS.md`: the result. A repository marked archived or stale is never recommended.

## Hosting in one table (no prices: they change)
| Host type | Examples | Good for |
|---|---|---|
| Edge / serverless | Cloudflare Workers and Pages with D1, R2, KV | Small and mid apps, shops, static sites; cheap to run; platform limits apply (for example a cap on password-hash rounds and on CPU time per request) |
| Front-end platforms | Vercel, Netlify | Next.js, Astro, static sites; read the terms on commercial use of free plans |
| App platforms | Railway, Render, Fly.io | Backends and databases without managing servers |
| Your own server | A VPS with Docker | Full control; you do updates, backups and security |

Every free plan has limits (size, requests, sleeping projects). Write the limits you rely on, and the date you checked them, in `.claude/context/stack.md`.

## Adding to the catalogue
Add a repository to `repos.json`, run `verify_repos.py`, and only then name it in a type file. Do not list a project you have not verified.
