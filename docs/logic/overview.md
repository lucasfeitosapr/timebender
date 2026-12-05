# Overview

Source: `backend/timebender/`, `frontend/src/lib/` (see ARCHITECTURE for the layout).

```mermaid
flowchart LR
  V[("Obsidian vault<br/>Markdown notes")] -->|read only| S["scan_vault<br/>(vault/scan.py)"]
  S --> SNAP["VaultSnapshot<br/>tasks · projects · issues"]
  SNAP --> API["GET /api/vault<br/>(api/app.py, schemas.py)"]
  API -->|JSON| C["getVault<br/>(lib/api/client.ts)"]
  C --> VS["vault state<br/>(lib/state/vault.svelte.ts)"]

  LS[("localStorage<br/>view prefs")] <--> SB["sidebar state<br/>order · collapsed · pins"]
  LS <--> TH["theme state"]

  VS --> SIDE["Sidebar"]
  VS --> CAL["Calendar"]
  SB --> SIDE
  SB --> CAL
  CS["calendar state<br/>month · today"] --> CAL
  TH --> HTML["html data-theme / data-bars / data-aero"]
```

- The vault is never written (milestone 1).
- Components never fetch: they read state, and only `lib/state` loads through `lib/api`.
- Sidebar and Calendar compute the same rows from the same state, which is why they line up.
