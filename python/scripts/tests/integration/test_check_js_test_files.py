"""Integration tests of the JS test layout check run over npm package directories under ``tmp_path``."""

from __future__ import annotations

from pathlib import Path

import pytest

from check_js_test_files import main


PACKAGE_LAYOUT = (
    "src/index.ts",
    "src/sub/deep.ts",
    "tests/.eslintrc",
    "tests/fixtures/",
    "tests/setup.ts",
    "tests/unit/.DS_Store",
    "tests/unit/.cache/stale.ts",
    "tests/unit/gone.test.ts",
    "tests/unit/helpers.ts",
    "tests/unit/index.test.ts",
    "tests/unit/sub/deep.test.ts",
)
"""An npm package directory with a layout problem of every kind; a path ending in ``/`` is a directory."""

PACKAGE_LAYOUT_FINDINGS = """\
<directory>/tests/fixtures: only the unit and integration directories belong under <directory>/tests
<directory>/tests/setup.ts: only the unit and integration directories belong under <directory>/tests
<directory>/tests/unit/gone.test.ts: tests <directory>/src/gone.ts, which does not exist
<directory>/tests/unit/helpers.ts: only <module>.test.ts files belong under <directory>/tests/unit
"""
"""The findings printed for ``PACKAGE_LAYOUT``, the directory shown as ``<directory>``."""

PACKAGE_LAYOUTS: dict[tuple[str, ...], tuple[int, str]] = {
    PACKAGE_LAYOUT: (1, PACKAGE_LAYOUT_FINDINGS),
    ("src/index.ts",): (0, ""),
    ("src/index.ts", "tests/integration/index.test.ts"): (0, ""),
}
"""The paths of an npm package directory, each with the check's exit code and printed findings."""


def write_tree(directory: Path, paths: tuple[str, ...]) -> None:
    """Write the paths of a directory tree, each file empty.

    Args:
        directory: The directory to create the tree in.
        paths: The paths to create; one ending in ``/`` is a directory.
    """
    directory.mkdir(parents=True)
    for relative in paths:
        path = directory / relative
        if relative.endswith("/"):
            path.mkdir(parents=True)
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.touch()


def test_package_directories_checked(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """Layout breaks fail the check with their findings; hidden paths and tests mirroring their modules pass it."""
    outcomes = {}
    for index, paths in enumerate(PACKAGE_LAYOUTS):
        directory = tmp_path / f"js{index}"
        write_tree(directory, paths)
        exit_code = main([str(directory)])
        outcomes[paths] = (exit_code, capsys.readouterr().err.replace(str(directory), "<directory>"))

    assert outcomes == PACKAGE_LAYOUTS
