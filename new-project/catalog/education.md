# Options: Education platform (courses, notes, question banks, mentoring)

Use this to build the options menu in `/new-project` (Step 3c) and the redesign options in `/audit-project`. Show the options, mark one Recommended, and let the owner mix them.

## Feature menu
- **Must:** sign-in, content pages or lessons, paid access with expiry, payment, a free sample, privacy page.
- **Recommended:** question banks with answers and explanations, progress, notes or PDFs with a per-buyer stamp, coupons and referrals, "continue where I left off", an admin or teacher app.
- **Optional:** discussion or mentor Q&A, live-class links, certificates, device limit, push notifications for new content.
- **Later:** adaptive tests, leaderboards, institution accounts, multi-teacher marketplace.

## Stack options
| Option | Good for | Watch out for | Repositories |
|---|---|---|---|
| **A. Existing LMS** | Courses, quizzes and grading out of the box; many institutions | Heavy to host and restyle; read the licence (Frappe LMS is AGPL-3.0: modifying and hosting it carries obligations) | frappe/lms, moodle/moodle |
| **B. Light custom web app** (static pages + serverless API + SQLite-type database; videos stay on a video site and are linked or embedded) | One teacher or a small institute; low cost; a look of your own | You build access rules, payments and expiry: use `checklists/payments.md` | honojs/hono, cloudflare/workers-sdk |
| **C. Content site + paid-notes shop** | Selling downloadable notes or PDFs | Piracy: stamp the buyer on every copy and limit downloads | astro (withastro/astro) for the site |
| **D. Wrap B as an app** | A Play Store listing | Store payment rules for digital goods (see mobile-app.md) | ionic-team/capacitor, expo/expo |

## Data and integrations
Relational database: users, grants (what each person bought, with date), orders, coupons, progress. Content files in object storage, not in database rows. SMS OTP if you want phone verification. Video: link to a video platform rather than hosting video yourself.

## Design directions
1. **Calm study look:** one colour per subject, large readable text, lots of white space.
2. **Exam-drill look:** progress bars, timers, bold answer states.
3. **Warm teacher-led look:** the teacher's photo and voice at the centre.

## Pitfalls
Access that never expires or never renews; refund policy missing; copied textbook figures and text (copyright: use your own or openly licensed material only); one account shared by many people; answers shipped to the browser before purchase; no way to move to a new phone.

## Checklists that apply
security, payments, database-choice, ui-design, seo-sharing, production-readiness

## Extra questions to ask for this type
- Who learns (age, exam, language)? Free, paid, or both?
- How long does a purchase last?
- Where do videos live today?
- Do you need a device limit or a per-buyer stamp?
- Is any of the content from someone else (copyright)?

Verified repositories for the names above: see `REPOS.md` (re-run `verify_repos.py` before relying on stars or dates). Hosting plans, prices and free-tier limits change: read the provider's page on the day you decide.
