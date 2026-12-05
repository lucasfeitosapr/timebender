# References

Why each choice, with a source. Add a line whenever a step leans on something new.
Format: **Topic** — what we take from it → where it applies here.

## Architecture and process
- **Architecture Decision Records** — Michael Nygard (2011), summarized by Martin Fowler:
  short records of one decision each, with context and consequences.
  https://martinfowler.com/bliki/ArchitectureDecisionRecord.html
  → decision records; they move into this repo (T6, Lucas, 5 dec), the vault links to them.
- **Local-first software** — Ink & Switch (Kleppmann, Wiggins, van Hardenberg, McGranaghan, 2019):
  seven ideals: fast, multi-device, offline, collaboration, longevity, privacy, user ownership.
  https://www.inkandswitch.com/local-first/
  → VISION principle 2; local files, no cloud. (We take speed, offline, longevity, ownership;
  collaboration and multi-device are out of scope.)
- **Functional core, imperative shell** — Gary Bernhardt, talk "Boundaries" (2012).
  https://www.destroyallsoftware.com/talks/boundaries
  → ARCHITECTURE rule 1: pure `vault/` and `domain/`, I/O at the edges.
- **Conventional Commits** — a small grammar for commit messages.
  https://www.conventionalcommits.org/
  → WORKFLOW step 6.

## Frontend
- **Svelte 5 runes** — explicit reactive state (`$state`, `$derived`, `$effect`).
  https://svelte.dev/docs/svelte/v5-migration-guide
- **Shared state in `.svelte.ts` modules** — Svelte docs: runes work in `.svelte.js/.ts` files,
  which is how state is shared across components; exported state must be mutated,
  not reassigned. https://svelte.dev/docs/svelte/svelte-js-files
  → `lib/state/*.svelte.ts`.
- **Vite release policy** — majors follow the Node.js end-of-life schedule; pin versions
  and upgrade deliberately. https://vite.dev/releases
  → ARCHITECTURE "Stack".
- **WAI-ARIA Authoring Practices Guide (APG)** — keyboard interaction and visible,
  predictable focus for custom widgets.
  https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/
  → calendar bars and board cards need keyboard paths, not only drag.

- **TypeScript `strict` and friends** — TSConfig reference: `strict`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes` catch undefined/optional mistakes at compile time.
  https://www.typescriptlang.org/tsconfig/
  → `frontend/tsconfig.json` ("we type everything", Lucas).

## Backend
- **App factory, no globals** — build the app from explicit settings so tests can make
  their own instance. FastAPI testing guide: https://fastapi.tiangolo.com/tutorial/testing/
  → `create_app(settings)`.
- **mypy strict** — https://mypy.readthedocs.io/en/stable/command_line.html#cmdoption-mypy-strict
  → the Python side is fully typed too.
- **FastAPI version pinning** — FastAPI is 0.x; breaking changes can land in minor
  versions, so pin to a minor range. https://fastapi.tiangolo.com/deployment/versions/
- **FastAPI `app.frontend()`** — serves a built frontend folder (added mid-2026).
  https://fastapi.tiangolo.com/release-notes/
  → serving `frontend/dist` in builds (if FastAPI is approved).

## Visual
- **Design tokens (DTCG format, 2025.10, first stable version)** — W3C Design Tokens
  Community Group: a standard JSON format for tokens, with theming support.
  https://www.designtokens.org/ · https://www.w3.org/community/design-tokens/
  → our tokens are CSS-only today; the primitive/semantic split keeps an export to DTCG
  JSON possible later (e.g. for Figma).
- **Categorical color** — a fixed, validated hue order; never cycle hues; identity never by
  color alone. Checked with a palette validator (lightness band, chroma, separation for
  normal and color-blind vision) → `docs/prototypes/README.md`, `lib/domain/palette.ts`.
- **`prefers-reduced-motion`** — MDN: https://developer.mozilla.org/docs/Web/CSS/@media/prefers-reduced-motion
  → durations drop to 0.
- **`backdrop-filter`** — MDN: https://developer.mozilla.org/docs/Web/CSS/backdrop-filter
  → the glass blur (`--glass-blur`).
- **Frutiger Aero** — named by Sofi Xian (CARI); corporate tech look c. 2005–2013:
  glossy surfaces, skeuomorphism, humanist sans-serif type, nature motifs.
  https://cari.institute/aesthetics/frutiger-aero · https://en.wikipedia.org/wiki/Frutiger_Aero
  → `themes/aero.css`; used with modern UX (clear hierarchy, readable contrast).
- **Frutiger Aero Archive** — community archive of the era's wallpapers, icons, videos and
  media. https://frutigeraeroarchive.org/ → mood board when pushing "more Aero".
- **Windows User Experience Interaction Guidelines** (Microsoft, Windows 7 / Vista) — the
  original rules behind the Win7 look: glass frames, visuals, controls, text tone.
  https://learn.microsoft.com/windows/win32/uxguide/guidelines (no longer updated, kept
  as an archive) → window frame, buttons, the restrained use of glass (`GlassWindow`).
- **Calm technology** — Mark Weiser and John Seely Brown, "Designing Calm Technology"
  (Xerox PARC, 1995): technology that informs without demanding attention. Principles
  formalized by Amber Case, *Calm Technology* (O'Reilly). https://calmtech.com/ ·
  https://en.wikipedia.org/wiki/Calm_technology
  → VISION principle 1: soft tails, fades, no alarms; extra information layers off by default.

## Documentation
- **Mermaid** — diagrams as text in Markdown; rendered by GitHub and Obsidian, diffable in git.
  https://mermaid.js.org/ → `docs/logic/` (intent diagrams per module, WORKFLOW step 7).
