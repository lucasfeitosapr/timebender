# Overview

Source: `backend/timebender/`, `frontend/src/lib/` (see ARCHITECTURE for the layout).

```mermaid
flowchart LR
  V[("Obsidian vault<br/>Markdown notes")] -->|read only| S["scan_vault<br/>(vault/scan.py)"]
  S --> SNAP["VaultSnapshot<br/>tasks · projects · issues"]
  SNAP --> API["GET /api/vault<br/>(api/app.py, schemas.py)"]
  API -->|JSON| C["getVault<br/>(lib/api/client.ts)"]
  C --> VS["vault state<br/>(lib/state/vault.svelte.ts)"]
  V -->|names, sizes, times| ST["vault_stamp<br/>(vault/stamp.py)"]
  ST -->|GET /api/vault/stamp every 5 s| VS

  LS[("localStorage<br/>view prefs")] <--> SB["sidebar state<br/>order · collapsed · pins"]
  LS <--> TH["theme state"]
  LS <--> VW["view state<br/>calendar, board or history · list · markers"]
  LS <--> PN["pins state<br/>pinned timers"]

  VS --> SIDE["Sidebar"]
  VS --> CAL["Calendar"]
  SB --> SIDE
  SB --> CAL
  VS --> NP["Not planned yet list"]
  VS --> BO["Board"]
  SB --> NP
  SB --> BO
  VW -->|calendar view| SIDE
  VW -->|calendar view| CAL
  VW -->|calendar view| NP
  VW -->|board view| BO
  CS["calendar state<br/>month · today"] --> CAL
  TH --> HTML["html data-theme / data-bars / data-aero"]
  TAPI["/api/time/day, /range and POSTs<br/>(lib/api/client.ts)"] <--> TS["timers state<br/>running · server clock offset"]
  TS --> TM["Timers strip<br/>above both views"]
  TS --> TT["▶ / ■ on board cards,<br/>list cards, sidebar rows"]
  TS --> TD["Today panel<br/>entries · spent · edit"]
  PN --> TM
  TAPI <--> HS["history state<br/>week or month · project filter"]
  HS --> HI["History view"]
  VW -->|history view| HI
```

- Through milestone 2 the vault is never written. Milestone 3 adds card-date writes
  (DATA-MODEL "Write-back"); they join this diagram in the step that builds them.
- Components never fetch: they read state, and only `lib/state` loads through `lib/api`.
- Sidebar and Calendar compute the same rows from the same state, which is why they line up.
- Every view orders projects the same way (sidebar order, project colours from the same pins).
