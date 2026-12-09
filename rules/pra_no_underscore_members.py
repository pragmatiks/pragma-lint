from dataclasses import dataclass
from enum import Enum
from typing import Any

from pydantic import BaseModel, PrivateAttr


# ruleid: pra-no-underscore-members
_registry: dict[str, int] = {}
# ruleid: pra-no-underscore-members
_counter = 0
# ruleid: pra-no-underscore-members
_first, second = 1, 2
# ruleid: pra-no-underscore-members
[third, _fourth] = [3, 4]


# ruleid: pra-no-underscore-members
def _build_payload(value: Any) -> Any:
    # ruleid: pra-no-underscore-members
    _payload = value
    return _payload


# ruleid: pra-no-underscore-members
async def _fetch_remote(value: Any) -> Any:
    return value


class UnexposedStream:
    """Holds a stream without a public accessor."""

    # ruleid: pra-no-underscore-members
    _limit: int = 1
    # ruleid: pra-no-underscore-members
    _pending: list[int]

    def __init__(self, jetstream: Any, other: Any) -> None:
        """Store the stream."""
        # ruleid: pra-no-underscore-members
        self._jetstream = jetstream
        # ruleid: pra-no-underscore-members
        self._annotated: int = 2
        # ruleid: pra-no-underscore-members
        self.public, self._hidden = jetstream, jetstream
        # ruleid: pra-no-underscore-members
        self._other = other

    # ruleid: pra-no-underscore-members
    def _jetstream_ready(self) -> bool:
        return True


# ok: pra-no-underscore-members
_late: int = 0


class Holder:
    """Shares a name with a module variable that has an accessor."""

    # ruleid: pra-no-underscore-members
    _shared: int = 0

    def __init__(self, value: int) -> None:
        """Store the value."""
        # ruleid: pra-no-underscore-members
        self._late = value
        cls_value = value
        # ok: pra-no-underscore-members
        type(self)._shared = cls_value


def late() -> int:
    return _late


# ok: pra-no-underscore-members
__all__ = ["Stream"]
# ok: pra-no-underscore-members
_ = len("ignored")
# ok: pra-no-underscore-members
first, _ = 1, 2
# ok: pra-no-underscore-members
_current_stream: Any = None
# ok: pra-no-underscore-members
_default_client = None


# ok: pra-no-underscore-members
def handle_error(_request: Any, value: Any, *, _strict: bool = False) -> Any:
    return value


class Stream:
    """Exposes its stream through a same-named property."""

    def __init__(self, jetstream: Any, client: Any) -> None:
        """Store the stream and client."""
        # ok: pra-no-underscore-members
        self._jetstream = jetstream
        # ok: pra-no-underscore-members
        self._client, self.name = client, "stream"
        # ok: pra-no-underscore-members
        self.__mangled = 1

    @property
    def jetstream(self) -> Any:
        """Return the stream."""
        return self._jetstream

    def client(self) -> Any:
        """Return the client."""
        return self._client

    @classmethod
    def create(cls, jetstream: Any) -> Any:
        """Build a stream.

        Returns:
            The new stream.
        """
        return cls(jetstream, None)


@dataclass
class Record:
    """Keeps its label behind a property."""

    # ok: pra-no-underscore-members
    _label: str = ""

    @property
    def label(self) -> str:
        """Return the label."""
        return self._label


class Color(Enum):
    """Names its colors and resolves unknown values."""

    # ok: pra-no-underscore-members
    _ignore_ = ["shade"]
    RED = 1

    # ok: pra-no-underscore-members
    @staticmethod
    def _generate_next_value_(name: str, start: int, count: int, last_values: list[Any]) -> Any:
        """Derive each auto value from the member name.

        Returns:
            The member name.
        """
        return name

    # ok: pra-no-underscore-members
    @classmethod
    def _missing_(cls, value: object) -> Any:
        """Resolve an unknown value.

        Returns:
            The red member.
        """
        return cls.RED


def current_stream() -> Any:
    """Return the current stream.

    Returns:
        The current stream.
    """
    return _current_stream


def default_client() -> Any:
    """Return the default client.

    Returns:
        The default client.
    """
    return _default_client


def configure_default_client(client: Any) -> None:
    """Replace the default client.

    Args:
        client: The new default client.
    """
    global _default_client
    # ok: pra-no-underscore-members
    _default_client = client


class Reference(BaseModel):
    """Caches its resolved value in pydantic private attributes."""

    # ok: pra-no-underscore-members
    _resolved: Any = PrivateAttr(default=None)
    # ok: pra-no-underscore-members
    _attempts = PrivateAttr(default=0)

    def bind(self, value: Any, request: Any) -> None:
        """Store the resolved value and a parsed body on the request.

        Args:
            value: The resolved value to cache.
            request: The request that receives the parsed body.
        """
        # ok: pra-no-underscore-members
        self._resolved = value
        # ok: pra-no-underscore-members
        self._attempts = 1
        # ok: pra-no-underscore-members
        request._json = value
