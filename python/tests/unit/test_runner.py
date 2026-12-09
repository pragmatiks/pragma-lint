"""Unit tests of the semgrep command the runner builds and of how it reads semgrep's JSON output."""

from __future__ import annotations

from pathlib import Path

from pragmatiks_lint.findings import Finding
from pragmatiks_lint.runner import Language, build_semgrep_command, parse_semgrep_output


COMMAND_PREFIX = ("semgrep", "--config", "rules", "--json", "--quiet", "--x-ignore-semgrepignore-files")
"""Arguments every command starts with, for the rules directory ``rules``."""

DEFAULT_EXCLUDES = (
    *("--exclude", "_darcs"),
    *("--exclude", "build/"),
    *("--exclude", "vendor/"),
    *("--exclude", "*.min.js"),
    *("--exclude", "node_modules/"),
    *("--exclude", ".yarn/"),
    *("--exclude", ".venv/"),
    *("--exclude", "_opam/"),
    *("--exclude", "_build/"),
    *("--exclude", "_cargo/"),
)
"""Exclude arguments for semgrep's default ignore list without its test directory entries."""

SEMGREPIGNORE = "generated/\n# comment\n\n!keep.py\n:include .gitignore\ntests/\n/test\nsrc/testsuite/x\n  spaced/  \n"
"""A ``.semgrepignore`` text with every kind of entry the runner drops beside two it keeps."""

COMMANDS: dict[tuple[str, Language], list[str]] = {
    ("", "all"): [*COMMAND_PREFIX, *DEFAULT_EXCLUDES, "src"],
    ("", "python"): [*COMMAND_PREFIX, *DEFAULT_EXCLUDES, "--include", "*.py", "src"],
    ("", "ts"): [
        *COMMAND_PREFIX,
        *DEFAULT_EXCLUDES,
        *("--include", "*.ts", "--include", "*.tsx", "--include", "*.js", "--include", "*.jsx"),
        "src",
    ],
    (SEMGREPIGNORE, "all"): [
        *COMMAND_PREFIX,
        *DEFAULT_EXCLUDES,
        *("--exclude", "generated/", "--exclude", "spaced/"),
        "src",
    ],
}
"""A ``.semgrepignore`` text and a language mode, each with the command that scans ``src``."""

FULL_RESULT = (
    '{"path": "src/module.py", "start": {"line": 3}, "check_id": "pra-srp-and-or-name",'
    ' "extra": {"severity": "ERROR", "message": "Split it."}}'
)
"""A semgrep result carrying every field the runner reads."""

OUTPUTS: dict[str, list[Finding] | str] = {
    "": [],
    "{}": [],
    '{"results": "none"}': [],
    f'{{"results": [{FULL_RESULT}, "stray"]}}': [
        Finding(path="src/module.py", line=3, rule_id="pra-srp-and-or-name", severity="ERROR", message="Split it.")
    ],
    '{"results": [{"start": {"line": "3"}, "extra": "text"}]}': [
        Finding(path="", line=1, rule_id="", severity="INFO", message="")
    ],
    "  \n": "semgrep printed output that is not JSON: Expecting value: line 2 column 1 (char 3)",
    "Traceback (most recent call last):": (
        "semgrep printed output that is not JSON: Expecting value: line 1 column 1 (char 0)"
    ),
    "[]": "semgrep printed JSON that is not an object",
    '"results"': "semgrep printed JSON that is not an object",
}
"""Semgrep standard outputs, each with the findings read from it or the error it raises."""


def describe_parse(output: str) -> list[Finding] | str:
    """Describe what parsing one semgrep standard output gives.

    Args:
        output: A semgrep standard output.

    Returns:
        The findings read from the output, or the message of the error it raises.
    """
    try:
        return parse_semgrep_output(output)
    except RuntimeError as error:
        return str(error)


def test_semgrep_command_built() -> None:
    """The command bypasses .semgrepignore files and excludes the defaults plus the kept non-test entries."""
    assert {
        key: build_semgrep_command(Path("rules"), key[0], key[1], [Path("src")]) for key in COMMANDS
    } == COMMANDS


def test_semgrep_output_parsed() -> None:
    """Each results mapping becomes a finding with defaults; output that is not a JSON object raises."""
    assert {output: describe_parse(output) for output in OUTPUTS} == OUTPUTS
