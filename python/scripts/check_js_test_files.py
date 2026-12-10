#!/usr/bin/env python3
"""Fail when a file under ``js/tests`` breaks the test layout.

``js/tests`` holds only the ``unit`` and ``integration`` directories, and every
file under them is a ``<name>.test.ts`` whose path mirrors a source module:
``tests/<layer>/<sub>/<name>.test.ts`` tests ``js/src/<sub>/<name>.ts``. Hidden files
and directories, such as ``.DS_Store`` and editor swap files, are skipped at any depth.

Run from the repository root as ``python3 python/scripts/check_js_test_files.py js``, naming the npm package
directory; prints one line per finding and exits 1 when there is any, 2 on a usage error.
"""

from __future__ import annotations

import sys
from pathlib import Path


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


def check_test_file(package_directory: Path, layer_directory: Path, path: Path) -> list[str]:
    """Check that one file under a test layer mirrors a source module.

    Args:
        package_directory: The npm package, ``js``.
        layer_directory: ``js/tests/<layer>``.
        path: A file under it.

    Returns:
        The findings for the file.
    """
    if not path.name.endswith(TEST_FILE_SUFFIX):
        return [f"{path}: only <module>{TEST_FILE_SUFFIX} files belong under {layer_directory}"]

    relative = path.relative_to(layer_directory)
    source_path = (
        package_directory / "src" / relative.parent / (relative.name.removesuffix(TEST_FILE_SUFFIX) + SOURCE_SUFFIX)
    )

    if source_path.is_file():
        return []

    return [f"{path}: tests {source_path}, which does not exist"]


def check_tests(package_directory: Path) -> list[str]:
    """Check every file under the package's ``tests``, hidden ones aside.

    Args:
        package_directory: The npm package, ``js``, which holds ``tests``.

    Returns:
        The findings for the tests.
    """
    tests_directory = package_directory / "tests"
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
            for finding in check_test_file(package_directory, child, path)
        )

    return findings


def main(arguments: list[str]) -> int:
    """Check the tests of the npm package directory named by the single argument.

    Args:
        arguments: The command-line arguments: the npm package directory alone.

    Returns:
        0 when the layout holds or the package has no ``tests``, 1 when it breaks, 2 on a usage error.
    """
    if len(arguments) != 1:
        print("usage: python3 python/scripts/check_js_test_files.py <npm package directory>", file=sys.stderr)
        return 2

    package_directory = Path(arguments[0])
    findings = check_tests(package_directory) if (package_directory / "tests").is_dir() else []

    for finding in findings:
        print(finding, file=sys.stderr)

    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
