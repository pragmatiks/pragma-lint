"""Unit tests of the paths the test layout check derives and of its usage error."""

from __future__ import annotations

from pathlib import Path

import pytest

from check_test_files import compute_script_test_paths, compute_source_path, main


SOURCE_PATHS: dict[tuple[str, str, str], str] = {
    ("src/package", "tests/unit/test_report.py", "tests/unit"): "src/package/report.py",
    ("scripts", "scripts/tests/integration/tools/test_sync.py", "scripts/tests/integration"): "scripts/tools/sync.py",
}
"""A module directory, a test file and its layer, each with the module the test file mirrors."""

SCRIPT_TEST_PATHS: dict[str, list[str]] = {
    "scripts/check.py": ["scripts/tests/unit/test_check.py", "scripts/tests/integration/test_check.py"],
    "scripts/tools/sync.py": [
        "scripts/tests/unit/tools/test_sync.py",
        "scripts/tests/integration/tools/test_sync.py",
    ],
}
"""A script, each with the test files that may test it, unit layer first."""


def test_source_paths_computed() -> None:
    """A test file's path under its layer, without the ``test_`` prefix, names its module."""
    assert {
        (module_directory, test_file, layer): str(
            compute_source_path(Path(module_directory), Path(test_file), Path(layer))
        )
        for module_directory, test_file, layer in SOURCE_PATHS
    } == SOURCE_PATHS


def test_script_test_paths_computed() -> None:
    """A script's test file mirrors its path under ``scripts/tests/<layer>``, in each layer."""
    assert {
        script: [str(path) for path in compute_script_test_paths(Path("scripts"), Path(script))]
        for script in SCRIPT_TEST_PATHS
    } == SCRIPT_TEST_PATHS


def test_usage_rejected(capsys: pytest.CaptureFixture[str]) -> None:
    """A run without exactly one package directory argument prints the usage and exits 2."""
    assert [main(arguments) for arguments in ([], [".", "more"])] == [2, 2]
    assert capsys.readouterr().err == "usage: python3 scripts/check_test_files.py <python package directory>\n" * 2
