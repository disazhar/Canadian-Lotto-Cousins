# AI_BRAIN.md — [[PROJECT_NAME]] Domain Knowledge

# Read this file before ANY discussion of domain logic, business rules, or data contracts.
# This is the source of truth for what the system CAN and CANNOT do.

---

## 1. Domain Rules

### Business Logic Constraints
[[Fill: core rules that govern your domain. Examples:]]
- [[e.g., "Orders cannot be refunded after 30 days"]]
- [[e.g., "Inventory cannot go below 0 — reject order if stock unavailable"]]
- [[e.g., "User must verify email before placing first order"]]
- [[e.g., "Prices are always stored in smallest currency unit (paise/cents)"]]

### Rate Limits & Quotas
[[Fill: external API and system limits. Examples:]]
- [[e.g., "Stripe: 100 req/sec live mode, 25 req/sec test mode"]]
- [[e.g., "SendGrid: 100 emails/day on free tier"]]
- [[e.g., "OpenAI: 10,000 TPM on gpt-4o"]]

### Time / Schedule Constraints
[[Fill: when things can/cannot happen. Examples:]]
- [[e.g., "Payments processed 24/7 — no maintenance windows"]]
- [[e.g., "Reports generated at 02:00 UTC daily"]]
- [[e.g., "Cache invalidated every 5 minutes"]]

---

## 2. Data Contracts

### Input Schema
[[Fill: what data your system accepts and validates. Example:]]

| Field | Required | Type | Validation |
|-------|----------|------|-----------|
| [[field_name]] | Yes/No | string/int/bool | [[rule]] |

### Output Schema
[[Fill: what your system produces. Example:]]

| Field | Type | Description |
|-------|------|-------------|
| [[field_name]] | [[type]] | [[purpose]] |

### Data Quality Rules
[[Fill: freshness, completeness, accuracy requirements. Examples:]]
- [[e.g., "Product prices must be < 5 minutes stale during checkout"]]
- [[e.g., "User profile must have email + name before any purchase"]]
- [[e.g., "NEVER use cached data for payment amount calculations"]]

---

## 3. Anti-Patterns (What Has Failed Before)

[[Fill as you discover bugs and edge cases. Examples:]]
- [[e.g., "Decimal precision: always use integer cents/paise — float arithmetic causes ₹0.01 errors at scale"]]
- [[e.g., "Timezone: always store UTC in DB, convert to IST only at display layer"]]
- [[e.g., "Webhook idempotency: Stripe sends duplicate webhooks — MUST check event ID before processing"]]
- [[e.g., "Race condition: two simultaneous orders can oversell — use DB transaction with row lock"]]

---

## 4. Guardrails (What Claude Must NEVER Do)

**HARD STOPS — no exceptions:**
- [[e.g., "NEVER process real payments without idempotency key"]]
- [[e.g., "NEVER delete user data without soft-delete + 30-day recovery window"]]
- [[e.g., "NEVER expose raw DB errors to frontend — sanitize all error messages"]]
- [[e.g., "NEVER store plain-text passwords — always bcrypt with cost ≥ 12"]]
- [[e.g., "NEVER skip auth middleware on any route that touches user data"]]

**Environment Guards:**
- [[e.g., "NEVER use live payment credentials in development/staging"]]
- [[e.g., "NEVER run DB migrations without backup confirmation"]]

---

## 5. Domain-Specific Vocabulary

[[Fill: terms that have specific meaning in your domain — prevents Claude from misinterpreting them]]

| Term | Meaning in [[PROJECT_NAME]] |
|------|---------------------------|
| [[term]] | [[definition]] |

---

## 6. External System Behaviors

[[Fill: quirks of external APIs/services you integrate with. Examples:]]
- [[e.g., "Stripe webhook: delivery not guaranteed exactly once — design for at-least-once"]]
- [[e.g., "Supabase realtime: messages can arrive out of order — use sequence IDs"]]
- [[e.g., "SendGrid bounce handling: must process bounce webhooks or account gets suspended"]]

---

*Last updated: [[DATE]]*
*Update this file when: domain rules change, new anti-patterns discovered, integration quirks found.*
