# Prototypes

Throwaway visual explorations kept as design references. Not part of the app build.
Open the HTML files directly in a browser.

| File | What | Decision |
|---|---|---|
| `aero-variants.html` | Same calendar screen in 4 variants: Win7 + Eco, Win7 classic, Aero "limpo", Eco + flat bars. Fill slider and a "project family" toggle. Token sets map onto `styles/tokens.css`. | Look: **Win7 + Eco** (Lucas, 5 dec). Bars: glossy (variant 1). |
| `undated-calendar.html` | Vault question T4: the calendar when notes have no `start`/`end`. a = example vault with dates (incl. start-only, end-only, soft tail), b = `updated` as a "last edited" marker, c = "not planned yet" side list. Real vault titles and `updated` values (5 dec), mix freely, presets. | **a + c**, b as an optional toggle (Lucas, 5 dec). Fades and soft tail kept. |

## Project palette (Eco)
Seven hues in a **fixed assignment order**, checked with the dataviz palette validator
(lightness band, chroma floor, adjacent color-vision-deficiency and normal-vision separation):

orchid `#a95fd0` · lagoon `#1fb0a6` · coral `#ef6552` · ocean `#1e95d4` · sunflower `#e0960f` · berry `#d64d8f` · leaf `#74b83a`

- Sunflower was darkened from `#f2a91e` (too light for the band).
- An 8th hue (indigo) was tried and dropped: it collides with orchid and ocean.
- Identity is never color alone: project names sit next to every swatch and bar.
- More projects than hues: see "Scaling the palette" in the vault decision note.
