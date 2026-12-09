import os
from collections.abc import Mapping


def resolve_token() -> str | None:
    # ruleid: pra-env-read-deep
    return os.getenv("PRAGMA_TOKEN")


def resolve_injected_token(environment: Mapping[str, str]) -> str | None:
    # ok: pra-env-read-deep
    return environment.get("PRAGMA_TOKEN")
