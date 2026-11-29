from typing import Any


_registry: dict[str, int] = {}
_counter = 0
_first, second = 1, 2
[third, _fourth] = [3, 4]


def _build_payload(value: Any) -> Any:
    _payload = value
    return _payload


async def _fetch_remote(value: Any) -> Any:
    return value


class Stream:
    """Holds a stream without a public accessor."""

    _limit: int = 1
    _pending: list[int]

    def __init__(self, jetstream: Any, other: Any) -> None:
        """Store the stream."""
        self._jetstream = jetstream
        self._annotated: int = 2
        self.public, self._hidden = jetstream, jetstream
        other._foreign = jetstream

    def _jetstream_ready(self) -> bool:
        return True
