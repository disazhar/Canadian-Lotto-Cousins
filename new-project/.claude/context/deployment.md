# Deployment — [[PROJECT_NAME]]

## Environments

| Env | URL | Branch | DB |
|-----|-----|--------|----|
| Development | `http://localhost:[[PORT]]` | any | local |
| Staging | `[[STAGING_URL]]` | `staging` | [[staging DB]] |
| Production | `[[PRODUCTION_URL]]` | `main` | [[prod DB]] |

## Pre-Deploy Checklist
Run these BEFORE any deploy:
- [ ] All tests passing locally
- [ ] No `.env` secrets in staged files (`git diff --cached | grep -i key`)
- [ ] DB migration tested on staging (if schema change)
- [ ] Smoke test against staging environment

## Deploy Commands

### Frontend (e.g., Vercel)
```bash
# Auto-deploy on push to main
git push origin main
# Manual: vercel --prod
```

### Backend (e.g., Docker on VPS)
```bash
# SSH to VPS
ssh [[USER]]@[[VPS_HOST]]

# Pull latest and rebuild
cd [[PROJECT_PATH]]
git pull origin main
docker compose build --no-cache [[SERVICE_NAME]]
docker compose up -d [[SERVICE_NAME]]

# Verify
docker compose ps
docker compose logs --tail=50 [[SERVICE_NAME]]
```

### Database migrations
```bash
# Always backup first
[[BACKUP_COMMAND — e.g., pg_dump or supabase db dump]]

# Run migration
[[MIGRATION_COMMAND — e.g., alembic upgrade head or prisma migrate deploy]]

# Verify
[[VERIFY_COMMAND — e.g., SELECT * FROM schema_migrations ORDER BY id DESC LIMIT 5;]]
```

## Smoke Tests (run after every deploy)
```bash
# Health check
curl -sf [[PRODUCTION_URL]]/api/health | python3 -m json.tool

# [[Critical endpoint 1]]
curl -sf [[TEST_COMMAND_1]]

# [[Critical endpoint 2]]
curl -sf [[TEST_COMMAND_2]]
```
All must return 200. Any failure → rollback immediately.

## Rollback Procedure
```bash
# Backend: revert to previous Docker image
docker compose down [[SERVICE_NAME]]
git checkout HEAD~1
docker compose build [[SERVICE_NAME]]
docker compose up -d [[SERVICE_NAME]]

# DB: rollback migration (if needed)
[[ROLLBACK_COMMAND — e.g., alembic downgrade -1]]

# Frontend: Vercel instant rollback from dashboard
# vercel rollback [[DEPLOYMENT_URL]]
```

## VPS Paths (if applicable)
| What | Path |
|------|------|
| Project root | `[[/root/PROJECT_NAME or /home/USER/PROJECT]]` |
| Docker compose | `[[PATH_TO_DOCKER_COMPOSE]]` |
| .env file | `[[PATH_TO_ENV]]` |
| Logs | `[[PATH_TO_LOGS or docker compose logs]]` |

---

*Update this file when: infrastructure changes, new services added, deploy procedure changes.*
