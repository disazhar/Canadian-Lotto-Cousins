# Security checklist (SEC)

Run before each launch and after any change to login, payments or data access. Report what was checked and what was not: never claim "no mistakes".

## Secrets and environment
- SEC-01 (H) [all] No secret appears in any file that is served to the public or bundled into the client. Verify: grep the public/dist folders for key prefixes and markers (`sk_`, `rzp_live`, `AKIA`, `-----BEGIN`, `api_key`, `secret`).
- SEC-02 (H) [all] `.env` is not committed and is ignored by git and `.claudeignore`; `.env.example` holds names only. Verify: `git ls-files | grep -i env`.
- SEC-03 (H) [all] No secret in git history. Verify: run a scanner (for example gitleaks or trufflehog) over the full history. Not a git repo: initialise git with a pre-commit secret scan.
- SEC-04 (M) [payments,api] Test and live keys are separate; the code refuses live keys in development.
- SEC-05 (M) [all] Any key ever pasted into a chat, log or screenshot is rotated.

## Access control
- SEC-10 (H) [web,api] No admin, debug, export or test route is reachable in production. Verify: grep the router for `/admin`, `/debug`, `/export`, `/test`; request each.
- SEC-11 (H) [auth] Every route that reads or writes user data checks login BEFORE the database call, and checks ownership. Verify: sign in as user A and request user B's record id: must be refused.
- SEC-12 (H) [auth,payments] Roles, prices and amounts come from the server, never from the browser. Verify: send a changed `role` or `amount` in a request: must be ignored.
- SEC-13 (M) [auth] Session cookies are HttpOnly, Secure and SameSite; they expire; logout ends the session.
- SEC-14 (H) [auth] Passwords are hashed with Argon2id (else scrypt, bcrypt, or PBKDF2-SHA256 at 600,000 rounds or more). If the platform caps the rounds (Cloudflare Workers caps PBKDF2 at 100,000), mix in a secret server-side pepper. Passwords are never stored reversibly or logged. Login, reset and OTP are rate limited, with a lockout.

## Input and output
- SEC-20 (H) [db] Every database query is parameterised. Verify: grep for string-built SQL (`+`, template strings, `.format`, f-strings inside a query).
- SEC-21 (H) [web] Anything a user typed is escaped when shown. Verify: grep for `innerHTML`, `dangerouslySetInnerHTML`, `v-html`, `document.write` with user data; try `<img src=x onerror=alert(1)>` in each text field.
- SEC-22 (M) [api] The server validates type, length and format of every field and ignores unknown fields. Uploads: allowed types and size only, stored outside any executable path.
- SEC-23 (M) [web,auth] Cookie-authenticated POSTs are protected against cross-site requests (SameSite plus an Origin check, or tokens). Verify: POST with a foreign `Origin`: must be refused.

## Browser and transport
- SEC-30 (H) [web] HTTPS only, with HSTS.
- SEC-31 (M) [web] Security headers on every response: Content-Security-Policy, X-Content-Type-Options, frame protection (X-Frame-Options or `frame-ancestors`), Referrer-Policy, Permissions-Policy. Verify: `curl -I <url>`.
- SEC-32 (M) [api] CORS names allowed sites; never `*` together with credentials.
- SEC-33 (M) [api] Rate limits on login, signup, OTP, password reset, payments, search and promo-code entry. Verify: a loop of requests ends in HTTP 429.

## Hygiene
- SEC-40 (M) [all] Debug mode is off and errors show no stack trace, SQL or file paths.
- SEC-41 (M) [all] Dependencies are audited and updated (`npm audit`, `pip-audit`); unused packages, routes, test accounts and sample data are removed.
- SEC-42 (M) [web] No exposed files. Verify: request `/.git/config`, `/.env`, `/backup.sql`, `*.map`, `/admin`; directory listing off.
- SEC-43 (H) [db] The database is not open to the internet without authentication; the app uses a least-privilege account; backups are encrypted and kept apart.
- SEC-44 (M) [all] Logs never contain passwords, tokens, OTPs, card numbers or personal data.
- SEC-45 (L) [web] Third-party scripts are few and pinned (integrity hash where possible).

## Process
- SEC-50 (H) [all] A security review (`/security-review` or the security-reviewer agent) ran on the final code. Every finding is fixed or recorded with a reason.
- SEC-51 (M) [all] The report states what was checked, what was not checked, and what needs a real test (for example a live payment).
