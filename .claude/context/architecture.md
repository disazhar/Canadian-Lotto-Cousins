# Architecture

```
results page (or Lottizen API) --> GitHub Action --+
manual "Run workflow" form ------------------+--> site/data/draws.json --> GitHub Pages --> browser
                                                                          (engine runs in the browser)
```
No server, database or login. Weights are recalculated from the draw history on every load.
