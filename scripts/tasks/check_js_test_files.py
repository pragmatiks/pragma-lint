#!/usr/bin/env python3
"""Fail when a file under ``js/tests`` breaks the test layout.

``js/tests`` holds only the ``unit`` and ``integration`` directories, and every
file under them is a ``<name>.test.ts`` whose path mirrors a source module:
``tests/<layer>/<sub>/<name>.test.ts`` tests ``js/src/<sub>/<name>.ts``. Hidden files
and directories, such as ``.DS_Store`` and editor swap files, are skipped at any depth.

Run from the repository root as ``python3 scripts/tasks/check_js_test_files.py``;
prints one line per finding and exits 1 when there is any.
"""

from __future__ import annotations

import sys
from pathlib import Path


JS_PACKAGE_DIRECTORY = Path("js")
"""The npm package, whose tests are TypeScript."""

LAYERS = frozenset({"unit", "integration"})
"""Directories allowed directly under ``js/tests``."""

TEST_FILE_SUFFIX = ".test.ts"
"""Suffix of every test file's name."""

SOURCE_SUFFIX = ".ts"
"""Suffix of every source module's name."""


def is_hidden(relative_path: Path) -> bool:
    """Tell whether a path has a hidden part, one whose name starts with a dot.

    Args:
        relative_path: A path relative to the directory being walked.

    Returns:
        True when any part of the path is hidden.
    """
    return any(part.startswith(".") for part in relative_path.parts)


def check_test_file(layer_directory: Path, path: Path) -> list[str]:
    """Check that one file under a test layer mirrors a source module.

    Args:
        layer_directory: ``js/tests/<layer>``.
        path: A file under it.

    Returns:
        The findings for the file.
    """
    if not path.name.endswith(TEST_FILE_SUFFIX):
        return [f"{path}: only <module>{TEST_FILE_SUFFIX} files belong under {layer_directory}"]

    relative = path.relative_to(layer_directory)
    source_path = (
        JS_PACKAGE_DIRECTORY
        / "src"
        / relative.parent
        / (relative.name.removesuffix(TEST_FILE_SUFFIX) + SOURCE_SUFFIX)
    )

    if source_path.is_file():
        return []

    return [f"{path}: tests {source_path}, which does not exist"]


def check_tests(tests_directory: Path) -> list[str]:
    """Check every file under the package's ``tests``, hidden ones aside.

    Args:
        tests_directory: ``js/tests``.

    Returns:
        The findings for the tests.
    """
    findings: list[str] = []

    for child in sorted(tests_directory.iterdir()):
        if is_hidden(child.relative_to(tests_directory)):
            continue

        if child.name not in LAYERS or not child.is_dir():
            findings.append(f"{child}: only the unit and integration directories belong under {tests_directory}")
            continue

        findings.extend(
            finding
            for path in sorted(child.rglob("*"))
            if path.is_file() and not is_hidden(path.relative_to(child))
            for finding in check_test_file(child, path)
        )

    return findings


def main() -> int:
    """Check the npm package's tests.

    Returns:
        0 when the layout holds, else 1.
    """
    tests_directory = JS_PACKAGE_DIRECTORY / "tests"
    findings = check_tests(tests_directory) if tests_directory.is_dir() else []

    for finding in findings:
        print(finding, file=sys.stderr)

    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main())
