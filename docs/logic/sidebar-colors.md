# Sidebar: order and colors

Source: `frontend/src/lib/domain/sidebar.ts`, `lib/state/sidebar.svelte.ts`,
`lib/features/sidebar/Sidebar.svelte`. Decision: vault `2026-12-05-timebender-look`.

## Order: `orderProjects`, `moveKey`
```mermaid
flowchart LR
  A[Saved order] --> B[Keep keys that still exist,<br/>drop duplicates]
  C[Projects from the API] --> D[Append the ones not in the saved order]
  B --> E[Visible order]
  D --> E
  E -- drag or Alt+↑/↓ --> F[moveKey: take the key out,<br/>insert at the new index, clamped]
  F --> G[Save to localStorage]
```

## Pinned colors: `pinColors` (runs when new projects appear)
```mermaid
flowchart TD
  K[Next project key] --> P{Already pinned?}
  P -- yes --> K
  P -- no --> F{In a family?<br/>2+ keys share the prefix before the first dash}
  F -- no --> S{A free hue left?<br/>7 in fixed order}
  S -- yes --> S1[Pin hue, base tier]
  S -- no --> S2[Stay unpinned: neutral]
  F -- yes --> H{Family has a hue?<br/>or a member already pinned}
  H -- yes --> T[Use that hue]
  H -- no --> S3{A free hue left?}
  S3 -- yes --> T2[Give the family the next free hue]
  S3 -- no --> S2
  T --> TR[Tier: lowest unused of deep, base, light;<br/>past three, reuse]
  T2 --> TR
```

## Which color is shown: `pinColor`
```mermaid
flowchart LR
  A{Any open task?} -- no --> R[Resting: neutral<br/>the pin is kept]
  A -- yes --> B{Pinned?}
  B -- no --> R2[Neutral]
  B -- yes --> C[Hue in its tier:<br/>deep = mix with black, base, light = mix with white]
```

Colors follow the project, never its position: reordering or removing projects repaints nothing.
