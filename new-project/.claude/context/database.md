# Database — [[PROJECT_NAME]]

## Connection

| Mode | Host | Port | Use for |
|------|------|------|---------|
| Direct | `[[DB_HOST]]` | `[[PORT]]` | Migrations, admin queries |
| Pooled | `[[POOL_HOST]]` | `[[POOL_PORT]]` | Application (connection pooling) |
| Local dev | `localhost` | `5432` | Development |

Connection string env var: `DATABASE_URL`
Never hardcode host/port/credentials anywhere outside `.env`.

## Database Type
`[[Postgres / MySQL / MongoDB / SQLite / Supabase]]`

## Schema / Tables

### [[table_1_name]]
| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | uuid / serial | No | gen_random_uuid() | Primary key |
| `created_at` | timestamptz | No | now() | Creation time (always UTC) |
| `[[column]]` | [[type]] | [[yes/no]] | [[default]] | [[purpose]] |

### [[table_2_name]]
| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| ... | ... | ... | ... | ... |

## Indexes

| Table | Column(s) | Type | Purpose |
|-------|-----------|------|---------|
| `[[table]]` | `[[col]]` | btree | [[reason]] |

## Connection Rules
- Application ALWAYS uses pooled connection
- Migrations use direct connection
- Max pool size: `[[N]]` connections
- Never use `SELECT *` in production queries — name columns explicitly
- Always use parameterized queries — never string interpolation for user input

## Timezone Rule
- ALL timestamps stored as UTC in DB
- Convert to user's timezone ONLY at display layer
- Never store local time in DB

## Data Safety Rules
- Soft-delete only for user data (add `deleted_at` column, never `DELETE`)
- Hard `DELETE` only for: temp records, expired sessions, anonymized data
- All financial amounts stored as integers (smallest unit: cents/paise) — never float

---

*Update this file when: schema changes, new tables added, indexes modified.*
