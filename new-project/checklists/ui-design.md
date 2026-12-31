# UI design checklist (UI)

Source: the owner's saved UI-tools post (2026-12-30: "same purple gradient and three feature cards") plus a real readability pass on a shop and an app.

## Readability and use
- UI-01 (H) Body text contrast is at least 4.5:1 and large text at least 3:1, in light and dark mode. Verify: a contrast checker, or a design linter's contrast rule. Small badges and pills are the usual failure.
- UI-02 (H) Tap targets are at least 44 x 44 px on mobile.
- UI-03 (H) A disabled control looks disabled in more than fading: use a clear style, a `not-allowed` cursor, and say why when it matters.
- UI-04 (M) Keyboard focus is visible on every interactive element.
- UI-05 (M) Every form field has a visible label and its own error message.
- UI-06 (M) Every screen has loading, empty and error states, each with a next step ("Try again", "Add your first...").
- UI-07 (M) Colour is never the only signal; add text or an icon.

## Layout and speed
- UI-10 (M) Responsive from a 360 px phone to a wide desktop; no sideways scrolling.
- UI-11 (M) No layout shift: images and embeds have set width and height.
- UI-12 (M) Images are lazy-loaded and modern formats (WebP) when large; lists are paginated.
- UI-13 (L) Animations respect `prefers-reduced-motion`.

## Not looking "AI-made"
- UI-20 (M) One source of design tokens (colours, spacing, type sizes, radius). No colour repeated as a raw hex in many places.
- UI-21 (M) The look is decided by the product's own brand or content, not a default. Warning signs: purple-to-blue gradient, three identical feature cards, centred hero with a gradient button, stock sparkle icons.
- UI-22 (M) A short type scale (about 4-6 sizes), two font weights, a 4 or 8 px spacing grid.
- UI-23 (L) Icons come from one set. Emoji as interface icons is a deliberate choice, not an accident.
- UI-24 (M) Real content, never lorem ipsum. Plain headlines that say what the page is.

## Tools (pick by the project's stack; read each tool's instructions file before installing)
| Tool | What it does | Good for | Skip when |
|---|---|---|---|
| **Hallmark** (github.com/nutlope/hallmark, MIT) | Audit, Redesign and Study modes; a file-reading linter | Any HTML/CSS/JS or React project: use AUDIT mode only | You have a fixed brand: do not let Redesign override it |
| **Unslop** (github.com/heydamir/unslop) | A checklist skill that lists "AI-made" giveaways on a screen | Any HTML/CSS project | Little to find on a page that is already distinctive |
| **Astryx** (Meta design system, MIT, beta) | React component system | New React projects | Plain HTML/JS projects |
| **21st.dev MCP** | Searchable catalogue of React + Tailwind components | New React/Tailwind projects | Anything else; its AI generation is paid |
| **Hairline** | Isometric line art that follows the cursor | A marketing hero on a desktop site | Mobile-first apps (no cursor) |

Details on stars, licences and prices came from public pages on 2026-12-30 and were not re-verified. Tools are instructions written by strangers: read them first, and keep the project's own brand and readability rules above anything a tool says.
