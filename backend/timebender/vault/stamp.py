"""A cheap fingerprint of the vault (milestone 2, step 07): the page asks for it every few
seconds and reloads the vault only when it changes. Reads file metadata, never contents."""

from __future__ import annotations

import hashlib
from pathlib import Path

from timebender.vault.scan import markdown_files


def vault_stamp(vault: Path) -> str:
    """Changes when a note the scan reads is added, removed, renamed or saved."""
    root = vault.resolve()
    digest = hashlib.sha1(usedforsecurity=False)
    for path in markdown_files(root):  # sorted, same skips as scan_vault
        try:
            st = path.stat()
            line = f"{path.relative_to(root).as_posix()}\0{st.st_mtime_ns}\0{st.st_size}\n"
        except OSError:
            line = f"{path.relative_to(root).as_posix()}\0gone\n"
        digest.update(line.encode("utf-8"))
    return digest.hexdigest()[:16]
