# Options: Content site (blog, marketing site, documentation, portfolio)

Use this to build the options menu in `/new-project` (Step 3c) and the redesign options in `/audit-project`. Show the options, mark one Recommended, and let the owner mix them.

## Feature menu
- **Must:** fast pages, readable on phones, unique title and description per page, contact method, privacy page.
- **Recommended:** sitemap, sharing previews, a way to edit content without code, analytics you can explain to visitors, a custom domain.
- **Optional:** newsletter, search, comments, multi-language, dark mode.
- **Later:** member area, paid content.

## Stack options
| Option | Good for | Watch out for | Repositories |
|---|---|---|---|
| **A. Static site generator** | Fast, cheap, easy to search-optimise; content in files | A developer or a built-in editor is needed to change content | withastro/astro |
| **B. Headless CMS + static or React front end** | Non-technical editors, structured content | One more service to host and secure | payloadcms/payload, strapi/strapi |
| **C. WordPress** | Editors who already know it; huge plugin choice | Plugin and update security; slower unless tuned | none checked |
| **D. Plain HTML and CSS** | A handful of pages | Everything by hand | none |

## Design directions
1. **Editorial:** big type, generous space, few colours.
2. **Product-led:** screenshots and a clear call to action first.
3. **Portfolio:** images first, minimal text.

## Pitfalls
Missing titles and descriptions; no sharing image; heavy images; contact forms flooded with spam (add a simple check and a rate limit); trackers added without telling visitors.

## Checklists that apply
security, ui-design, seo-sharing, production-readiness

## Extra questions to ask for this type
- Who edits the content, and how often?
- Which pages must be found on Google?
- Do you own a domain yet?
- Do you need forms, a newsletter or a shop later?

Verified repositories for the names above: see `REPOS.md` (re-run `verify_repos.py` before relying on stars or dates). Hosting plans, prices and free-tier limits change: read the provider's page on the day you decide.
