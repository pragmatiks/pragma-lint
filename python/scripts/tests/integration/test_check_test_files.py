"""Integration tests of the test layout check run over python package directories under ``tmp_path``."""

from __future__ import annotations

from pathlib import Path

import pytest

from check_test_files import main


TEST_MODULE = '"""Tests."""\n'
"""The text of a test module that defines no class."""

PACKAGE_LAYOUT = {
    "src/package/report.py": "",
    "src/package/sub/deep.py": "",
    "src/__pycache__/": None,
    "tests/__pycache__/": None,
    "tests/fixtures/": None,
    "tests/stray.py": "",
    "tests/integration/test_report.py": '"""Tests."""\n\n\nclass Case:\n    """A grouped test."""\n',
    "tests/unit/__pycache__/test_report.cpython-313.pyc": "",
    "tests/unit/conftest.py": 'class Fixture:\n    """A fixture holder."""\n',
    "tests/unit/helpers.py": "",
    "tests/unit/sub/test_deep.py": TEST_MODULE,
    "tests/unit/test_missing.py": TEST_MODULE,
    "tests/unit/test_report.py": TEST_MODULE,
    "scripts/README.md": "",
    "scripts/__pycache__/check.cpython-313.pyc": "",
    "scripts/check.py": "",
    "scripts/lonely.py": "",
    "scripts/tools/sync.py": "",
    "scripts/tests/notes.txt": "",
    "scripts/tests/integration/tools/test_sync.py": TEST_MODULE,
    "scripts/tests/unit/conftest.py": TEST_MODULE,
    "scripts/tests/unit/test_check.py": TEST_MODULE,
    "scripts/tests/unit/test_gone.py": TEST_MODULE,
}
"""A python package directory with a layout problem of every kind, each path with its text, ``None`` for a
directory."""

PACKAGE_LAYOUT_FINDINGS = """\
<directory>/tests/fixtures: only the unit and integration directories belong under <directory>/tests
<directory>/tests/integration/test_report.py:4: defines class Case; write tests as module-level functions
<directory>/tests/stray.py: only the unit and integration directories belong under <directory>/tests
<directory>/tests/unit/conftest.py:1: defines class Fixture; write tests as module-level functions
<directory>/tests/unit/helpers.py: only conftest.py and test_<module>.py files belong under <directory>/tests/unit
<directory>/tests/unit/test_missing.py: tests <directory>/src/package/missing.py, which does not exist
<directory>/scripts/tests/notes.txt: only the unit and integration directories belong under <directory>/scripts/tests
<directory>/scripts/tests/unit/test_gone.py: tests <directory>/scripts/gone.py, which does not exist
<directory>/scripts/lonely.py: has no test file; add <directory>/scripts/tests/unit/test_lonely.py or \
<directory>/scripts/tests/integration/test_lonely.py
"""
"""The findings printed for ``PACKAGE_LAYOUT``, the directory shown as ``<directory>``."""

PACKAGE_LAYOUTS: dict[tuple[tuple[str, str | None], ...], tuple[int, str]] = {
    (): (0, ""),
    (("tests/unit/test_report.py", TEST_MODULE),): (
        1,
        "<directory>/tests: <directory>/src must hold exactly one import package\n",
    ),
    (("src/first/", None), ("src/second/", None), ("tests/", None)): (
        1,
        "<directory>/tests: <directory>/src must hold exactly one import package\n",
    ),
    (("scripts/check.py", ""),): (
        1,
        "<directory>/scripts/check.py: has no test file; add <directory>/scripts/tests/unit/test_check.py or"
        " <directory>/scripts/tests/integration/test_check.py\n",
    ),
}
"""The paths of a python package directory, each with the check's exit code and printed findings."""


def write_tree(directory: Path, paths: dict[str, str | None]) -> None:
    """Write the paths of a directory tree.

    Args:
        directory: The directory to create the tree in.
        paths: Each path's text, ``None`` for a directory.
    """
    directory.mkdir(parents=True)
    for relative, text in paths.items():
        path = directory / relative
        if text is None:
            path.mkdir(parents=True)
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text)


def test_layout_problems_reported(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """Stray entries, files mirroring nothing, test classes and scripts without a test are reported; caches are not."""
    write_tree(tmp_path / "python", PACKAGE_LAYOUT)

    exit_code = main([str(tmp_path / "python")])

    assert (exit_code, capsys.readouterr().err.replace(str(tmp_path / "python"), "<directory>")) == (
        1,
        PACKAGE_LAYOUT_FINDINGS,
    )


def test_package_directories_checked(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """A package without tests or scripts passes; tests need one import package in src, and a script needs a test."""
    outcomes = {}
    for index, paths in enumerate(PACKAGE_LAYOUTS):
        directory = tmp_path / f"python{index}"
        write_tree(directory, dict(paths))
        exit_code = main([str(directory)])
        outcomes[paths] = (exit_code, capsys.readouterr().err.replace(str(directory), "<directory>"))

    assert outcomes == PACKAGE_LAYOUTS
