# Options: Mobile app (Android, iOS, or both)

Use this to build the options menu in `/new-project` (Step 3c) and the redesign options in `/audit-project`. Show the options, mark one Recommended, and let the owner mix them.

## Feature menu
- **Must:** the core task working offline-tolerant on a weak network, sign-in if needed, privacy policy URL, crash-free start, app icon and store listing text.
- **Recommended:** push notifications, in-app update prompt, deep links, a way to delete your account.
- **Optional:** biometric unlock, dark mode, widgets.
- **Later:** wearables, tablet layouts.

## Stack options
| Option | Good for | Watch out for | Repositories |
|---|---|---|---|
| **A. Installable web app (PWA)** | Cheapest; no store review; one codebase | Fewer device features, and weaker support on some phones | none |
| **B. Your web app inside an app shell** | A store listing for an existing web app; fast | The store may reject a thin wrapper; offline and push need care | ionic-team/capacitor, expo/expo |
| **C. React Native with Expo** | Native feel, one codebase for both phones, cloud builds | JavaScript/React skills; build-service limits | expo/expo |
| **D. Flutter** | One codebase with its own drawing engine | Dart language; larger app size | flutter/flutter |

## Store rules to read before you choose
- Both stores have rules about how digital goods and subscriptions are paid for inside an app. Read the current payments policy before building checkout.
- Google Play and the App Store need a privacy policy and a data-safety declaration. Keep your signing keys backed up.

## Design directions
1. **Native-feel:** the platform's own look, bottom tabs.
2. **Brand-led:** your colours and type, simple navigation.
3. **Content-first:** reading comfort, big text, minimal chrome.

## Pitfalls
Rejected store review; lost signing key; no way to update a broken release; ignoring the back button; huge first download; secrets inside the app file (they can be extracted).

## Checklists that apply
security, ui-design, production-readiness, payments (if selling)

## Extra questions to ask for this type
- Android only, or iPhone too?
- Does it need to work offline?
- Will you sell digital goods inside it?
- Do you already have a web app to reuse?

Verified repositories for the names above: see `REPOS.md` (re-run `verify_repos.py` before relying on stars or dates). Hosting plans, prices and free-tier limits change: read the provider's page on the day you decide.
