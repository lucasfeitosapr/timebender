# Theming

How TimeBender's look is built. Plain CSS custom properties in three layers;
no CSS-in-JS, no theme library, no runtime cost beyond setting attributes on `<html>`.

## The three layers

| Layer | File | Holds | Who reads it |
|---|---|---|---|
| 1. Primitives | `src/styles/primitives.css` | raw values: `--eco-orchid`, `--sky-500`, `--radius-md`, `--space-3`, `--dur-fast` | theme files only |
| 2. Semantic | `src/styles/themes/<theme>.css` | roles: `--surface-glass`, `--surface-content`, `--gloss`, `--text-ink`, `--accent`, `--project-<hue>` … | **components (only these)** |
| 3. Variants | attributes on `<html>` | `data-theme`, `data-bars`, `data-aero` | theme files and a few components |

Rule: a component never names a primitive or a hex color. If it needs a new role,
add a semantic token to every theme file.

## Variants (attributes on `<html>`)
Set by `src/lib/state/theme.svelte.ts` (the only module that touches them), validated
by `src/lib/theme/prefs.ts`, saved in `localStorage` (`timebender.theme.v1`), applied
before the app mounts so there is no flash.

| Attribute | Values | Effect |
|---|---|---|
| `data-theme` | `eco` (later `neon`) | which semantic set is active |
| `data-bars` | `gloss` (default), `flat` | task bar style, read by `ui/ProjectBar.svelte` |
| `data-aero` | `1`, `2` (default), `3` | glass blur and gloss strength (`--glass-blur`, `--gloss-top`, `--gloss-mid`) |

Why bars are styled in the component: a bar's look depends on its own project color
(`--c`, set per element). A custom property that uses `var(--c)` is resolved where it is
declared, so it can't live on `:root`.

## Adding a theme (e.g. neon)
1. Create `src/styles/themes/neon.css` with `[data-theme="neon"] { … }` setting every
   semantic token that `eco.css` sets (same names).
2. Import it in `src/styles/base.css`.
3. Add `"neon"` to `THEMES` in `src/lib/theme/prefs.ts` (tests cover the parsing).

## Project palette
Seven hues, fixed order, validated: orchid, lagoon, coral, ocean, sunflower, berry, leaf
(`src/lib/domain/palette.ts`, values in `docs/prototypes/README.md`).
- Never cycled: past seven, a project gets `--project-rest` (neutral).
- **Pinned** (`lib/domain/sidebar.ts`, `pinColors`): a project gets its hue the first
  time it is seen, saved in `localStorage` (`timebender.sidebar.v1`). Reordering,
  removing or adding projects never repaints one that already has a color.
- **Families:** keys that share the prefix before the first `-` (two or more, e.g.
  `alignerr-*`) share one hue in up to 3 shade tiers: deep (`color-mix` 78% with black),
  base, light (70% with white). A sibling that appears later joins the existing hue.
- **Resting:** a project with no open task shows `--project-rest`; its pin is kept, so
  it gets its own color back when work returns.
- Source: vault decision `2026-12-05-timebender-look`.

## Layout tokens
- `--row-height` (32px): sidebar rows and calendar lanes share it so they line up.
- `--sidebar-width` (260px).

## Motion and accessibility
- `prefers-reduced-motion: reduce` sets `--dur-*` to `0ms`.
- Focus is always visible (`:focus-visible` uses `--focus-ring`).
- Color never carries identity alone: names sit next to swatches and on bars.
