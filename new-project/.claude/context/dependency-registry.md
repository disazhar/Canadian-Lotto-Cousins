# Dependency Registry — [[PROJECT_NAME]]

Tracks cross-file dependencies discovered during change-impact analysis.
Updated by change-impact skill after every impactful change.

## Format
Each entry: `[VALUE_OR_CONSTANT] → [file:line] — [purpose]`

---

## Configuration Values

*(empty — populated as project grows)*

## Shared Constants

*(empty)*

## API Contracts (frontend ↔ backend)

*(empty — add when endpoints stabilize)*

## DB Column References (code that reads/writes specific columns)

*(empty)*

## Environment Variables Used

| Env Var | Files That Use It |
|---------|------------------|
| `DATABASE_URL` | *(add as discovered)* |
| `[[VAR_NAME]]` | *(add as discovered)* |

---

*Update this file: after any change-impact analysis reveals new dependency locations.*
*Purpose: prevents "fixed in one place, broken in another" — the #1 cause of silent bugs.*
