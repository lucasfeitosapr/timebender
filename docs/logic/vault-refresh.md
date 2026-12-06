# Vault auto-refresh

Source: `backend/timebender/vault/stamp.py` (`vault_stamp`), `GET /api/vault/stamp` and the
`stamp` field of `GET /api/vault` in `backend/timebender/api/app.py`,
`frontend/src/lib/domain/refresh.ts` (`watchVault`), `lib/state/vault.svelte.ts`
(`startVaultRefresh`, `VAULT_CHECK_MS`). Lucas picked the light check (6 dec): no file
watcher, no new dependency.

## The stamp
```mermaid
flowchart TD
  W[markdown_files: the notes scan_vault reads<br/>same skips: dot-folders, archive, node_modules] --> M[For each: path, modified time, size<br/>metadata only, never the contents]
  M --> H[sha1 of the list, first 16 hex = stamp]
  H --> S1[GET /api/vault/stamp]
  H --> S2[GET /api/vault: stamp taken before the scan<br/>a change during the scan shows up next check]
```
A note saved, added, removed or renamed changes the stamp. Pictures, `.obsidian` and
`archive` do not.

## The page
```mermaid
flowchart TD
  T[Every 5 s] --> C{Page visible, vault loaded,<br/>no load under way, no check running?}
  F[Back to the window:<br/>focus or tab shown again] --> C
  C -- no --> Z[Skip]
  C -- yes --> G[GET /api/vault/stamp]
  G -- server down --> Z
  G --> D{Same stamp as on screen?}
  D -- yes --> Z
  D -- no --> R[loadVault: the views update in place<br/>pins follow renamed tasks]
```
About 6 ms for the stamp on Lucas's vault, against 60 ms for a full scan (6 dec).
