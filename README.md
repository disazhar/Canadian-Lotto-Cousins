# Lucky Cousins: Canadian Lottery

One 7-number line (1-52) for each Tuesday and Friday Lotto Max draw.

**For fun only.** Draws are random. Nothing here predicts them or changes the 1 in 133,784,560 chance of matching all 7.

**Generate** shows six lines (the blended engine and five draw-to-draw rules) and highlights the one with the best past record. **Check** shows how those lines would have done on any past draw, and the record of every logic. **Results** holds the winning numbers and the Update button.

## Games
Lotto Max (7 of 52, Tuesday and Friday) and Ontario 49 (6 of 49, Wednesday and Saturday). Besides the draw-to-draw rules, a **built strategy** mixes two or three methods and keeps the best mix so far.

## MaxMillions and MAXPLUS
Admins keep the keys in **Settings** (a free [Gemini key](https://aistudio.google.com/apikey) and the GitHub token). In **Results**, add as many MaxMillions and MAXPLUS screenshots as you like, correct any misread numbers, then check or save them. The lines are saved with the draw, checked against your lines, and counted by one method. They are drawn separately from the main draw, so they cannot help predict it.

## Ontario 49 history
`site/data/ontario49.json` holds every draw from 1 October 1997 (3,018 draws), imported once from the results site. Rows that were clearly wrong were left out: a placeholder date, a Sunday, and three lines the source repeated 2 to 19 times. The engine learns from the latest 150 draws; statistics use them all.

## Unusual shapes
Generated lines skip rare shapes (three in a row, all odd or all even, all in one half, 1 2 first, the two highest last, only numbers 31 or under, sum in the outer 10%) and lines that have already won. `node scripts/shape-counts.mjs` counts every possible line and writes `site/data/shapes.json`. Every line still has the same chance of winning.

## Passwords
Run `node scripts/set-password.mjs`, then commit and push `site/data/access.json`. One password is shared with the cousins; the admin password also shows the admin tools and the Settings page, where both passwords can be changed later. This only locks the screen: the site's files are public.

If `.env` holds `ADMIN_GITHUB_TOKEN` and `GEMINI_API_KEY`, the script also stores them in `access.json`, encrypted with the admin password (14+ characters). Signing in as admin then unlocks them on that device, and Lock removes them. Anyone can download that file and try passwords against it, so use a long passphrase. After changing a key or password, run the script again.

## Publish on GitHub Pages
1. Create a GitHub repository and push this folder to its `main` branch.
2. In the repository: **Settings > Pages > Source: GitHub Actions**.
3. Open **Actions > Update results and deploy > Run workflow**. The page address appears on the finished run.

## Add a result
**Actions > Update results and deploy > Run workflow**: enter the date, the 7 numbers and the bonus. MaxMillions and MAXPLUS boxes take several lines, 7 numbers each, separated by `;`. To add those later, enter just the date and the lines.

## Automatic results
The workflow collects results after each draw from Lottery Explorer; no key is needed. The page's **Update results** button loads the newest saved result. MaxMillions and MAXPLUS lines are still entered by hand.

Optional: set the secret `RAPIDAPI_KEY` to use the [Lottizen API](https://lottizen.com/api) instead (not yet tried against the live API).

## Run locally
    node scripts/serve.mjs     # http://127.0.0.1:8080
    node --test

## Picks board service (cousins' numbers)

`worker/` is a small Cloudflare Worker with a D1 database. It stores each cousin's picks, the Lotto Max group line and extras, and who shares a Lotto Max draw. The website never holds the database; cousins sign in with their own password (the browser stretches it first, so the service only stores a hash of that).

- Deploy: `cd worker && npx wrangler@4.30.0 deploy` with `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the environment (from `.env`).
- First admin: put `PICKS_ADMIN_NAME` and `PICKS_ADMIN_PASSWORD` in `.env`, then `node worker/bootstrap.mjs`.
- Tests run with the rest (`node --test`); they use SQLite in memory with the same schema.
