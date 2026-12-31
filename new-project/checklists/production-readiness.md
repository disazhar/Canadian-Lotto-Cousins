# Production readiness (OPS)

Source: the owner's saved "32 prompts" post (2026-12-30), grouped, each with the condition under which it matters. Its closing advice is the order to follow: secure and backed up first, then fast, then scalable when users grow.

## 1. Secure and backed up (do first)
- OPS-01 (H) Run the full security checklist (`security.md`).
- OPS-02 (H) Automated backups of the database and of uploaded files, kept somewhere else (another provider or account), encrypted.
- OPS-03 (H) A restore has been tried at least once and the steps are written down. A backup nobody restored is a guess.
- OPS-04 (H) Backups are kept for a set time (for example daily for 30 days) and the failure of a backup is noticed (an alert, a banner or a log line someone reads).

## 2. Reliable
- OPS-10 (M) Calls to outside services have timeouts and a plain failure message.
- OPS-11 (M) Structured logs (one JSON line per event: time, event, ids, result). Never personal data or secrets.
- OPS-12 (H) One repeatable smoke test covers sign-up, sign-in, the main action and payment; it runs after each deploy and cleans up its test data.
- OPS-13 (M) Integration tests for the money path and for anything that handles access.
- OPS-14 (M) Rollback is possible and written down (previous version id, one command).
- OPS-15 (M) Latency and error rate are watched. The platform's free analytics is enough to start. Watch the slow tail (p95), not only the average.
- OPS-16 (L) [multi-service] Distributed tracing (OpenTelemetry) only when several services call each other.

## 3. Fast (measure first)
- OPS-20 (M) Search boxes wait about 100-300 ms after the last keystroke before querying (debounce).
- OPS-21 (M) Lists are paginated; no endpoint returns everything.
- OPS-22 (M) No N+1 queries: a loop must not run one query per row. Verify: count queries for one page view.
- OPS-23 (M) Images are sized, lazy-loaded, and WebP when large.
- OPS-24 (L) Compression (gzip/Brotli) is on. Most platforms and CDNs do this by default.
- OPS-25 (M) Caching only for measured slow reads. Never cache payment amounts, balances, or paid content.

## 4. Scalable (only when users or load grow)
- OPS-30 (L) Stateless servers: no user session held in one server's memory, so any copy can answer. Serverless platforms do this by design.
- OPS-31 (L) Heavy or slow work (reports, email, video, large imports) runs in a background queue, not in the web request.
- OPS-32 (L) A load balancer in front of several servers. A platform-managed edge or serverless runtime already provides it.
- OPS-33 (L) Circuit breakers on a flaky outside service: stop calling it for a while after repeated failures. Matters at high traffic.
- OPS-34 (M) Idempotency keys on every action that must not happen twice (payment, order, email send). See `payments.md`.

## 5. Feels good
- OPS-40 (M) Skeleton or loading states instead of a blank screen.
- OPS-41 (L) Optimistic UI only for harmless actions (like, bookmark). Never for money, bookings or anything the server may refuse.
- OPS-42 (M) Empty states that say what to do next.
- OPS-43 (L) Page transitions are decoration: add them last, if at all.
- See `ui-design.md` for readability, layout shift and responsive checks.
