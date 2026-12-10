"""Unit tests of how the JS test layout check spots hidden paths and rejects its usage."""

from __future__ import annotations

from pathlib import Path

import pytest

from check_js_test_files import is_hidden, main


HIDDEN_PATHS = {
    ".DS_Store": True,
    "sub/.index.test.ts.swp": True,
    ".cache/index.test.ts": True,
    "sub/index.test.ts": False,
}
"""Paths relative to a walked directory, each with whether one of its parts is hidden."""


def test_hidden_paths_spotted() -> None:
    """A path is hidden when any of its parts starts with a dot."""
    assert {path: is_hidden(Path(path)) for path in HIDDEN_PATHS} == HIDDEN_PATHS


def test_usage_rejected(capsys: pytest.CaptureFixture[str]) -> None:
    """A run without exactly one npm package directory argument prints the usage and exits 2."""
    assert [main(arguments) for arguments in ([], ["js", "more"])] == [2, 2]
    assert (
        capsys.readouterr().err == "usage: python3 python/scripts/check_js_test_files.py <npm package directory>\n" * 2
    )
