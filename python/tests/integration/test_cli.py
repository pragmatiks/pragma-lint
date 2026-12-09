"""Integration tests of the ``pragma lint`` commands, invoked in-process on files in a temporary directory."""

from __future__ import annotations

from importlib.metadata import entry_points
from pathlib import Path

import yaml
from typer.testing import CliRunner

from pragmatiks_lint import list_rules
from pragmatiks_lint._rules import bundled_rules_directory
from pragmatiks_lint.cli import app


MARKERS = ("No findings.", "pra-srp-and-or-name", "pra-env-read-deep", "pragmatiks-lint[check]")
"""Texts whose presence in the output of ``pragma lint check`` tells its outcomes apart."""

CHECKS: dict[tuple[str, str, str | None], tuple[int, list[str]]] = {
    ("module.py", "value = 1\n", None): (0, ["No findings."]),
    ("module.py", 'def build_and_save() -> None:\n    """Build."""\n', None): (1, ["pra-srp-and-or-name"]),
    ("service.py", 'import os\n\nTOKEN = os.environ["TOKEN"]\n', None): (0, ["pra-env-read-deep"]),
    ("module.py", "value = 1\n", "/nonexistent"): (1, ["pragmatiks-lint[check]"]),
}
"""A file name, its source and the ``PATH`` to run under (``None`` keeps the current one), each with the exit code
and the markers that ``pragma lint check`` on the file prints."""

SEVERITIES = {
    "pra-env-read-deep": "WARNING",
    "pra-exists-gated-read": "WARNING",
    "pra-if-chain-else-continue": "WARNING",
    "pra-io-prefix-mismatch": "WARNING",
    "pra-multi-underscore-unpack": "WARNING",
    "pra-no-abbreviations-python": "WARNING",
    "pra-no-test-double-fixture": "ERROR",
    "pra-no-underscore-members": "ERROR",
    "pra-optional-tuple-index": "WARNING",
    "pra-parsed-result-index": "WARNING",
    "pra-pure-call-result-dropped": "WARNING",
    "pra-pure-prefix-mismatch": "WARNING",
    "pra-srp-and-or-name": "ERROR",
    "pra-srp-and-or-name-js": "ERROR",
}
"""Every bundled rule id with its severity; an ``ERROR`` finding makes ``pragma lint check`` exit 1."""


def describe_check(directory: Path, key: tuple[str, str, str | None]) -> tuple[int, list[str]]:
    """Describe what ``pragma lint check`` gives on one file.

    Args:
        directory: Directory to write the file in.
        key: The file name, its source and the ``PATH`` to run under, ``None`` to keep the current one.

    Returns:
        The exit code and the markers found in the printed output, in ``MARKERS`` order.
    """
    file_name, source, path_variable = key
    file_path = directory / file_name
    file_path.write_text(source)

    result = CliRunner().invoke(
        app, ["check", str(file_path)], env=None if path_variable is None else {"PATH": path_variable}
    )

    return result.exit_code, [marker for marker in MARKERS if marker in result.stdout]


def test_paths_checked(tmp_path: Path) -> None:
    """Blocking findings or a missing semgrep exit 1; warnings alone or no findings exit 0."""
    assert {key: describe_check(tmp_path, key) for key in CHECKS} == CHECKS


def test_rules_listed() -> None:
    """``pragma lint rules list`` prints every bundled rule, each keeping the severity that decides if it blocks."""
    with bundled_rules_directory() as rules_directory:
        severities = {
            rule["id"]: rule["severity"]
            for rule_file in rules_directory.glob("*.yml")
            for rule in yaml.safe_load(rule_file.read_text())["rules"]
        }

    result = CliRunner().invoke(app, ["rules", "list"])

    assert (
        result.exit_code,
        [word for word in result.stdout.split() if word.startswith("pra-")],
        list_rules(),
        severities,
    ) == (0, sorted(SEVERITIES), sorted(SEVERITIES), SEVERITIES)


def test_plugin_entry_point_loaded() -> None:
    """The ``pragma.commands`` entry point named ``lint`` loads the plugin app."""
    entry_point = next(
        entry_point for entry_point in entry_points(group="pragma.commands") if entry_point.name == "lint"
    )

    assert (entry_point.value, entry_point.load() is app) == ("pragmatiks_lint.cli:app", True)
