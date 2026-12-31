# Backend Rules — [[PROJECT_NAME]]
# Language: [[Python / Node.js / Go / etc.]]
# Framework: [[FastAPI / Express / Gin / etc.]]

## Code Style

### Naming
- Functions/variables: `[[snake_case / camelCase]]`
- Classes: `[[PascalCase]]`
- Constants: `UPPER_SNAKE_CASE`
- Private functions: `_leading_underscore` (Python) or `_camelCase` (JS/TS)
- Route handlers: named after what they return, not HTTP method (`get_user` not `handle_get`)

### File Organization
```
[[Describe your project's backend folder structure. Example:]]
backend/
├── routes/          # FastAPI routers — one file per domain
├── models/          # Pydantic models / DB models
├── services/        # Business logic (no HTTP context here)
├── db.py            # DB connection pool
├── auth.py          # Auth helpers
└── main.py          # App entry point
```

### Function Size
- Max ~50 lines per function. If longer: extract sub-functions.
- One responsibility per function. If name has "and": split it.

## API Design Rules
- All responses: `{"data": ..., "error": null}` success / `{"data": null, "error": "message"}` failure
- HTTP status codes: 200 OK, 201 Created, 400 Bad Request, 401 Unauth, 403 Forbidden, 404 Not Found, 500 Server Error
- Never return raw DB errors — sanitize all error messages
- Validate ALL input at route layer before calling services
- Auth check BEFORE any DB query — never trust client-supplied user IDs

## Database Access Rules
- Always use parameterized queries — never f-string or .format() for SQL
- Use connection pool — never open/close connection per request
- Wrap multi-step operations in transactions
- Use `try/finally` to ensure connections are always returned to pool
- Log slow queries (> 500ms) but never log query parameters (may contain PII)

## Error Handling
```python
# Pattern: catch specific, log with context, return safe message
try:
    result = do_thing()
except SpecificError as e:
    logger.error("do_thing failed", extra={"user_id": uid, "error": str(e)})
    raise HTTPException(status_code=400, detail="Could not process request")
```
- NEVER: bare `except:` or `except Exception:` without logging
- NEVER: re-raise raw DB/internal errors to client
- ALWAYS: include request context in error logs (user_id, endpoint, relevant IDs)

## Security Rules
- Sanitize all user input before DB write
- Rate limit auth endpoints (login, password reset, OTP)
- Never log sensitive fields: password, token, card number, OTP
- JWT/session tokens: short expiry (15min access, 7d refresh)
- CORS: whitelist specific origins — never `*` in production

## Testing
- Unit tests for: business logic functions, validators, utility functions
- Integration tests for: DB queries, external API wrappers
- Test naming: `test_[[function]]_[[scenario]]_[[expected_outcome]]`
- Mock external APIs in unit tests, use real DB in integration tests

---

*Update this file when: switching frameworks, adopting new patterns, team style decisions.*
