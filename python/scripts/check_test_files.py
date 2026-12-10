#!/usr/bin/env python3
"""Fail when a test file or a script breaks the test layout.

``tests`` and ``scripts/tests`` each hold only the ``unit`` and
``integration`` directories. Under them, every file is a ``conftest.py`` or
a ``test_<name>.py`` whose path mirrors a module:
``tests/<layer>/<sub>/test_<name>.py`` tests
``src/<import package>/<sub>/<name>.py``, where the import package is the
one directory in ``src``, and ``scripts/tests/<layer>/<sub>/test_<name>.py``
tests the script ``scripts/<sub>/<name>.py``. A test file defines no class.
Every script, each ``.py`` file under ``scripts`` outside ``scripts/tests``,
has a test file in at least one layer. ``__pycache__`` directories are
skipped wherever they sit; a package without ``tests`` or ``scripts`` passes
that part.

Run as ``python3 scripts/check_test_files.py .`` from the python package
directory, naming that directory; prints one line per finding and exits 1
when there is any, 2 on a usage error.
"""

from __future__ import annotations

import ast
import sys
from pathlib import Path


SOURCE_DIRECTORY = Path("src")
"""Directory holding the package's one import package, relative to the package directory."""

TESTS_DIRECTORY = Path("tests")
"""Directory holding every test layer, relative to the package directory or to ``scripts``."""

SCRIPTS_DIRECTORY = Path("scripts")
"""Directory holding the repository scripts, relative to the package directory."""

LAYERS = ("unit", "integration")
"""Directories allowed directly under a tests directory, in the order findings name them."""

CONFTEST_NAME = "conftest.py"
"""Name of a pytest fixture module."""

TEST_FILE_PREFIX = "test_"
"""Prefix of every test module's name."""

BYTECODE_CACHE_NAME = "__pycache__"
"""Name of the directory Python writes compiled modules to, skipped everywhere."""


def compute_source_path(module_directory: Path, test_file: Path, layer_directory: Path) -> Path:
    """Compute the module a test module mirrors.

    Args:
        module_directory: The directory the layer mirrors: the import package
            under ``src``, or ``scripts``.
        test_file: A ``test_<name>.py`` under the layer.
        layer_directory: The layer, ``tests/<layer>`` or ``scripts/tests/<layer>``.

    Returns:
        ``<module directory>/<sub>/<name>.py``.
    """
    relative = test_file.relative_to(layer_directory)

    return module_directory / relative.parent / relative.name.removeprefix(TEST_FILE_PREFIX)


def compute_script_test_paths(scripts_directory: Path, script: Path) -> list[Path]:
    """Compute the test files that may test a script, one per layer.

    Args:
        scripts_directory: ``scripts``.
        script: A ``.py`` file under ``scripts``, outside ``scripts/tests``.

    Returns:
        ``scripts/tests/<layer>/<sub>/test_<name>.py`` for each layer, in ``LAYERS`` order.
    """
    relative = script.relative_to(scripts_directory)

    return [
        scripts_directory / TESTS_DIRECTORY / layer / relative.parent / f"{TEST_FILE_PREFIX}{relative.name}"
        for layer in LAYERS
    ]


def check_test_module(test_file: Path) -> list[str]:
    """Check that a test module defines no class.

    Args:
        test_file: A test module.

    Returns:
        One finding per class it defines.
    """
    tree = ast.parse(test_file.read_text(), filename=str(test_file))

    return [
        f"{test_file}:{node.lineno}: defines class {node.name}; write tests as module-level functions"
        for node in ast.walk(tree)
        if isinstance(node, ast.ClassDef)
    ]


def check_layer_file(module_directory: Path, layer_directory: Path, path: Path) -> list[str]:
    """Check one file under a test layer.

    Args:
        module_directory: The directory the layer mirrors: the import package
            under ``src``, or ``scripts``.
        layer_directory: The layer, ``tests/<layer>`` or ``scripts/tests/<layer>``.
        path: A file under the layer.

    Returns:
        The findings for the file.
    """
    if path.name == CONFTEST_NAME:
        return check_test_module(path)

    if not (path.name.startswith(TEST_FILE_PREFIX) and path.suffix == ".py"):
        return [f"{path}: only conftest.py and test_<module>.py files belong under {layer_directory}"]

    source_path = compute_source_path(module_directory, path, layer_directory)
    findings = check_test_module(path)

    if not source_path.is_file():
        findings.insert(0, f"{path}: tests {source_path}, which does not exist")

    return findings


def list_files(directory: Path) -> list[Path]:
    """List the files under a directory, outside every ``__pycache__``.

    Args:
        directory: The directory to walk.

    Returns:
        The files, sorted.
    """
    return [
        path
        for path in sorted(directory.rglob("*"))
        if path.is_file() and BYTECODE_CACHE_NAME not in path.relative_to(directory).parts
    ]


def list_import_packages(source_directory: Path) -> list[Path]:
    """List the directories under ``src``, outside ``__pycache__``.

    Args:
        source_directory: ``src``.

    Returns:
        The directories; empty when there is no ``src``.
    """
    if not source_directory.is_dir():
        return []

    return [path for path in source_directory.iterdir() if path.is_dir() and path.name != BYTECODE_CACHE_NAME]


def check_tests(tests_directory: Path, module_directory: Path) -> list[str]:
    """Check every file under a tests directory.

    Args:
        tests_directory: ``tests`` or ``scripts/tests``.
        module_directory: The directory its layers mirror: the import package
            under ``src``, or ``scripts``.

    Returns:
        The findings for the tests.
    """
    findings: list[str] = []

    for child in sorted(tests_directory.iterdir()):
        if child.name == BYTECODE_CACHE_NAME:
            continue

        if child.name not in LAYERS or not child.is_dir():
            findings.append(f"{child}: only the unit and integration directories belong under {tests_directory}")
            continue

        for path in list_files(child):
            findings.extend(check_layer_file(module_directory, child, path))

    return findings


def check_package_tests(package_directory: Path) -> list[str]:
    """Check the tests of the package's import package.

    Args:
        package_directory: The python package directory, holding ``src`` and ``tests``.

    Returns:
        The findings for ``tests``; empty when there is no ``tests``.
    """
    tests_directory = package_directory / TESTS_DIRECTORY

    if not tests_directory.is_dir():
        return []

    source_directory = package_directory / SOURCE_DIRECTORY
    import_packages = list_import_packages(source_directory)

    if len(import_packages) != 1:
        return [f"{tests_directory}: {source_directory} must hold exactly one import package"]

    return check_tests(tests_directory, import_packages[0])


def check_script_tests(package_directory: Path) -> list[str]:
    """Check the tests of the scripts, and that every script has one.

    Args:
        package_directory: The python package directory, holding ``scripts``.

    Returns:
        The findings for ``scripts/tests``, then one per script without a
        test file; empty when there is no ``scripts``.
    """
    scripts_directory = package_directory / SCRIPTS_DIRECTORY

    if not scripts_directory.is_dir():
        return []

    tests_directory = scripts_directory / TESTS_DIRECTORY
    findings = check_tests(tests_directory, scripts_directory) if tests_directory.is_dir() else []

    scripts = [script for script in list_files(scripts_directory) if script.suffix == ".py"]

    for script in scripts:
        if script.is_relative_to(tests_directory):
            continue

        test_paths = compute_script_test_paths(scripts_directory, script)

        if not any(test_path.is_file() for test_path in test_paths):
            findings.append(f"{script}: has no test file; add {' or '.join(map(str, test_paths))}")

    return findings


def main(arguments: list[str]) -> int:
    """Check the tests and scripts of the python package directory named by the single argument.

    Args:
        arguments: The command-line arguments: the python package directory alone.

    Returns:
        0 when the layout holds, 1 when it breaks, 2 on a usage error.
    """
    if len(arguments) != 1:
        print("usage: python3 scripts/check_test_files.py <python package directory>", file=sys.stderr)
        return 2

    package_directory = Path(arguments[0])
    findings = check_package_tests(package_directory) + check_script_tests(package_directory)

    for finding in findings:
        print(finding, file=sys.stderr)

    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
