# Project Brain — [[PROJECT_NAME]]

## 1. North Star
[[One sentence: what does this system do and why does it matter?]]
> "[[PROJECT_NAME]] helps [[target user]] to [[core action]] so that [[outcome]]."

## 2. Three-Layer Architecture

```
Layer 1: DATA
  [[What data comes in? From where? What does it produce?]]
  Sources: [[user input / external APIs / events / files]]
  Output: [[cleaned records / structured events / processed files]]

Layer 2: INTELLIGENCE / LOGIC
  [[What decisions or transformations happen?]]
  [[Rules, algorithms, ML models, business logic]]
  Output: [[scores / recommendations / alerts / computed results]]

Layer 3: ACTION / DELIVERY
  [[What does the system DO with the intelligence?]]
  [[UI display / emails / notifications / orders / reports]]
```

## 3. Output Contracts

### Core Output: [[Name, e.g., "Product Listing"]]
| Field | Required | Type | Description |
|-------|----------|------|-------------|
| `id` | Yes | uuid | Unique identifier |
| `[[field]]` | [[Yes/No]] | [[type]] | [[description]] |

### Core Output: [[Name, e.g., "Order"]]
| Field | Required | Type | Description |
|-------|----------|------|-------------|
| `id` | Yes | uuid | Unique identifier |
| `[[field]]` | [[Yes/No]] | [[type]] | [[description]] |

## 4. Success Metrics

| Metric | Target | Current | Notes |
|--------|--------|---------|-------|
| [[e.g., Page load time]] | [[e.g., < 2s p95]] | — | — |
| [[e.g., API error rate]] | [[e.g., < 0.1%]] | — | — |
| [[e.g., Checkout conversion]] | [[e.g., > 3%]] | — | — |

## 5. Non-Negotiable Guardrails
What Claude must NEVER do (overrides any other instruction):
- NEVER [[e.g., "commit .env files or credentials to git"]]
- NEVER [[e.g., "deploy to production without smoke tests passing"]]
- NEVER [[e.g., "delete user data without soft-delete + 30-day recovery"]]
- NEVER [[e.g., "use real payment credentials in dev environment"]]

## 6. Approved Build Plan
*(Copied word for word from the `/new-project` confirmation. Change it only through the clarify-and-approve loop.)*

**Building now:** [[features]]
**Not building (and why):** [[feature - reason]]
**Later:** [[features]]
**Applicable checklists:** [[security, payments, database-choice, ui-design, seo-sharing, production-readiness: keep only those that apply]]
**Open items (owner decides later):** [[...]]

## 7. Current Phase
*(Updated post-milestone)*

**Phase:** [[e.g., "Phase 1 — Core MVP"]]
**Status:** [[In progress / Complete]]
**Goal:** [[what this phase delivers]]

**Completed:**
- [ ] [[milestone 1]]

**In Progress:**
- [ ] [[current work]]

**Upcoming:**
- [ ] [[next milestone]]

## 7. Known Tech Debt

| Issue | Files Affected | Impact | Fix Approach |
|-------|----------------|--------|--------------|
| [[e.g., No rate limiting on auth endpoints]] | [[auth.py]] | [[Medium — brute force risk]] | [[Add slowapi limiter]] |

---

*Sections 1-5: update only when vision or contracts change.*
*Sections 6-7: update every milestone or session.*
