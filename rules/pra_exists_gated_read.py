from typing import Any


def read_optional_text(path: Any) -> Any:
    # ruleid: pra-exists-gated-read
    return path.read_text() if path.exists() else None


def read_guarded_text(path: Any) -> Any:
    if not path.exists():
        return None
    # ok: pra-exists-gated-read
    return path.read_text() if path.stat().st_size else ""
