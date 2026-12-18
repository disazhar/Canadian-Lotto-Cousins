# Project Brain - Seven Card Draw

## North star
A fun shared page where a group of friends gets one 7-number line before each Lotto Max draw and sees honestly how it compares with random picks.

## Layers
1. Data: `site/data/draws.json`, filled by a GitHub Action or the manual form.
2. Logic: `site/js/` strategies, self-adjusting weights, pattern tests.
3. Delivery: static page on GitHub Pages (Generate, Replay, Patterns, Check, Scoreboard).

## Success
- Same line for everyone for a given draw date.
- Scoreboard is walk-forward and shows random beside the engine.
- `node --test` passes.

## Guardrails
See `AI_BRAIN.md`.

## Current phase
Phase 1 - first build. Not yet published.

## Known gaps
- Automatic fetch needs a `RAPIDAPI_KEY` and is untested against the live API.
