# Options: Booking and appointments (clinic, consultant, salon)

Use this to build the options menu in `/new-project` (Step 3c) and the redesign options in `/audit-project`. Show the options, mark one Recommended, and let the owner mix them.

## Feature menu
- **Must:** services and durations, available slots, booking form, confirmation, cancel or reschedule by a private link, staff view, privacy notice and consent.
- **Recommended:** reminders by SMS or WhatsApp, deposit or full payment, buffer times, holidays and leave, a simple record of past bookings.
- **Optional:** video-call links, waiting list, review requests, multiple staff or locations.
- **Later:** prescriptions or records, insurance, a patient app, analytics.

## Stack options
| Option | Good for | Watch out for | Repositories |
|---|---|---|---|
| **A. Ready scheduling tool** | Working in an afternoon, calendar sync | Less control over data and look; check where your data is stored | calcom/cal.com (the repo now redirects to calcom/cal.diy: read its README and licence first) |
| **B. Custom booking inside your own app** | Your look, one account for the person, payment and reminders under your control | Double-booking, time zones and reminders are yours to get right | honojs/hono, drizzle-team/drizzle-orm |
| **C. Chat-first booking** (a WhatsApp link or form that staff confirm by hand) | Tiny practice, zero build | Does not scale; no automatic slots | none |

## Data and integrations
Relational database with a unique rule that makes a double-booked slot impossible. Store times in UTC and show local time. SMS or WhatsApp provider for reminders (check cost and sender approval). A separate private page for staff, with its own strong login.

## Design directions
1. **Reassuring and plain:** large buttons, few steps, calm colours.
2. **Premium and minimal:** for private consultants.
3. **Compact staff view:** a day list first, details on tap.

## Pitfalls
Two people booking the same slot; wrong time zone; no cancellation link; asking for health details you do not need; health details in chat messages, logs or screenshots; reminders sent without consent; missing privacy notice. For health data, find out which data-protection law applies where you work and follow it.

## Checklists that apply
security, database-choice, ui-design, production-readiness, payments (if deposits)

## Extra questions to ask for this type
- What is booked, for how long, and by whom?
- Do you take payment or a deposit?
- Who needs to see the bookings, on what device?
- What personal or health information do you really need to collect?

Verified repositories for the names above: see `REPOS.md` (re-run `verify_repos.py` before relying on stars or dates). Hosting plans, prices and free-tier limits change: read the provider's page on the day you decide.
