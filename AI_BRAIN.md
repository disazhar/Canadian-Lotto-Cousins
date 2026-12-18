# AI_BRAIN.md - Seven Card Draw

## Domain rules
- Lotto Max: draws Tuesday and Friday; 7 numbers + bonus from 1-52 (pool changed April 14, 2026). Only draws since then are used.
- MaxMillions and MAXPLUS lines pay only when all 7 match.
- Draw dates are Toronto dates.

## Data contract (`site/data/draws.json`)
`{ date, numbers[7], bonus, maxmillions?: [[7]], maxplus?: [[7]] }`, sorted by date. Validation lives in `scripts/update-draws.mjs`.

## External systems
- Results: read from Lottery Explorer (robots.txt allows the page; terms say nothing on automated access). Lottizen forbids scraping: API only, with "Data by Lottizen".
- No source found that serves MaxMillions / MAXPLUS lines to scripts; they are pasted in manually.

## Never
- Never claim the engine can predict a draw, or remove the notice on the page.
- Never let a prediction read the draw it predicts or any later one.
- Never commit API keys.
