"""A note's revision: the SHA-256 of its bytes (milestone 3). The reader and the writer share it."""

from __future__ import annotations

import hashlib


def note_rev(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()
