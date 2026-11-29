from dataclasses import dataclass
from enum import Enum
from typing import Any


__all__ = ["Stream"]
_ = len("ignored")
first, _ = 1, 2


def handle_error(_request: Any, value: Any, *, _strict: bool = False) -> Any:
    return value


class Stream:
    """Exposes its stream through a same-named property."""

    def __init__(self, jetstream: Any, client: Any) -> None:
        """Store the stream and client."""
        self._jetstream = jetstream
        self._client, self.name = client, "stream"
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

    _label: str = ""

    @property
    def label(self) -> str:
        """Return the label."""
        return self._label


class Color(Enum):
    """Names its colors and resolves unknown values."""

    _ignore_ = ["shade"]
    RED = 1

    @staticmethod
    def _generate_next_value_(name: str, start: int, count: int, last_values: list[Any]) -> Any:
        """Derive each auto value from the member name.

        Returns:
            The member name.
        """
        return name

    @classmethod
    def _missing_(cls, value: object) -> Any:
        """Resolve an unknown value.

        Returns:
            The red member.
        """
        return cls.RED
