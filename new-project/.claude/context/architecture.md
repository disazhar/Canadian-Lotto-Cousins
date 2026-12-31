# Architecture — [[PROJECT_NAME]]

## Data Flow (ASCII)

```
[[Fill with actual data flow after /new-project init. Example:]]

[User Browser]
     │ HTTPS
[[[FRONTEND_FRAMEWORK]] — [[DEPLOYMENT_FRONTEND]]]
     │ REST / WebSocket
[[[BACKEND_FRAMEWORK]] — [[DEPLOYMENT_BACKEND]]]
     │
  ┌──┴──────────────┐
[[[DATABASE]]]   [External APIs]
                 ├── [[API_1]]
                 ├── [[API_2]]
                 └── [[API_3]]
```

## System Layers

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | [[FRONTEND_FRAMEWORK]] | [[purpose]] |
| Backend API | [[BACKEND_FRAMEWORK]] | [[purpose]] |
| Database | [[DATABASE]] | [[purpose]] |
| Cache | [[CACHE — e.g., Redis / none]] | [[purpose]] |
| Queue | [[QUEUE — e.g., Bull, Celery / none]] | [[purpose]] |
| Auth | [[AUTH — e.g., NextAuth, Supabase Auth]] | [[purpose]] |

## API Endpoints

| Method | Path | Purpose | Auth Required |
|--------|------|---------|--------------|
| GET | `/api/health` | Health check | No |
| [[method]] | `[[path]]` | [[purpose]] | [[yes/no]] |

## Database Tables

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `[[table_name]]` | [[purpose]] | [[col1, col2]] |

## External Integrations

| Service | Purpose | Credential Env Var |
|---------|---------|-------------------|
| [[service]] | [[purpose]] | `[[ENV_VAR_NAME]]` |

## Service Map (where things run)

| Service | Where | Managed by |
|---------|-------|-----------|
| Frontend | [[e.g., Vercel]] | [[e.g., Vercel auto-deploy]] |
| Backend API | [[e.g., Railway / VPS]] | [[e.g., Docker Compose]] |
| Database | [[e.g., Supabase / Railway Postgres]] | [[e.g., Supabase managed]] |
| Background jobs | [[e.g., Railway worker / cron]] | [[e.g., systemd timer]] |

## Cron / Scheduled Jobs

| Time (UTC) | Job | Purpose |
|-----------|-----|---------|
| [[HH:MM]] | [[script or workflow]] | [[purpose]] |

## n8n Workflows (if using n8n)

| Workflow ID | Name | Trigger | Purpose |
|-------------|------|---------|---------|
| [[ID]] | [[name]] | [[webhook / cron / manual]] | [[purpose]] |

---

*Update this file when: adding endpoints, changing services, new integrations.*
