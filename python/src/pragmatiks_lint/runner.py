"""Semgrep runner for bundled Pragmatiks rules."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any, Literal

from pragmatiks_lint._rules import bundled_rules_directory
from pragmatiks_lint.findings import Finding


Language = Literal["python", "ts", "all"]
DEFAULT_EXCLUDED_PATTERNS = (
    "_darcs",
    "build/",
    "vendor/",
    "*.min.js",
    "node_modules/",
    ".yarn/",
    ".venv/",
    "_opam/",
    "_build/",
    "_cargo/",
)
TEST_DIRECTORY_NAMES = frozenset({"tests", "test", "testsuite"})
SEMGREP_MISSING_MESSAGE = "semgrep is not installed; install pragmatiks-lint[check] to run the Pragmatiks semgrep rules"


def run_check(paths: list[Path], language: Language = "all") -> list[Finding]:
    """Run bundled semgrep rules against paths.

    The ignore policy, which ``build_semgrep_command`` describes, takes its entries from the ``.semgrepignore`` in
    the current working directory.

    Args:
        paths: Files or directories to scan, passed to semgrep as written.
        language: Language mode selecting the scanned file extensions.

    Returns:
        Structured semgrep findings.

    Raises:
        RuntimeError: If the semgrep executable is not installed (it ships with the ``pragmatiks-lint[check]``
            extra), or if semgrep times out, exits with an infrastructure error or prints output that is not a
            JSON object.
    """  # noqa: DOC502
    with bundled_rules_directory() as rules_directory:
        semgrepignore_text = read_semgrepignore(Path(".semgrepignore"))
        command = build_semgrep_command(rules_directory, semgrepignore_text, language, paths)
        return run_semgrep(command)


def build_semgrep_command(
    rules_directory: Path, semgrepignore_text: str, language: Language, paths: list[Path]
) -> list[str]:
    """Build the semgrep command that scans paths with the rules in a directory.

    Test directories (``tests/``, ``test/``, ``testsuite/``) are always scanned. Every ``.semgrepignore`` file is
    bypassed, and the ignore policy is rebuilt as ``--exclude`` arguments: semgrep's default ignore list without
    its test entries, plus the entries of ``semgrepignore_text``, except any entry naming a test directory, a
    negation (``!``) or a directive (``:include``). Gitignored files stay out through semgrep's git filter.

    Note:
        ``--x-ignore-semgrepignore-files`` is the only semgrep switch that drops the default ignore list from
        the command line, and semgrep labels it internal. ``DEFAULT_EXCLUDED_PATTERNS`` mirrors the default
        list of the ``semgrep`` floor in ``pyproject.toml``; a semgrep upgrade re-checks both.

    Args:
        rules_directory: Directory holding the semgrep rule files.
        semgrepignore_text: Text of the consumer's root ``.semgrepignore``; empty when there is none.
        language: Language mode selecting the scanned file extensions.
        paths: Files or directories to scan, passed to semgrep as written.

    Returns:
        The command's arguments, executable first, emitting JSON findings.
    """
    return [
        "semgrep",
        "--config",
        str(rules_directory),
        "--json",
        "--quiet",
        "--x-ignore-semgrepignore-files",
        *exclude_arguments(semgrepignore_text),
        *language_includes(language),
        *[str(path) for path in paths],
    ]


def run_semgrep(command: list[str]) -> list[Finding]:
    """Run a semgrep command that emits JSON and collect its findings.

    Args:
        command: The semgrep command's arguments, executable first, as ``build_semgrep_command`` builds them.

    Returns:
        Structured semgrep findings, as ``parse_semgrep_output`` reads them from semgrep's standard output.

    Raises:
        RuntimeError: If the executable is not found (it ships with the ``pragmatiks-lint[check]`` extra), if
            semgrep runs longer than 600 seconds, if it exits with a status other than 0 (no findings) or 1
            (findings), or if its standard output is not a JSON object.
    """  # noqa: DOC502
    try:
        result = subprocess.run(command, capture_output=True, check=False, text=True, timeout=600)
    except FileNotFoundError as error:
        raise RuntimeError(SEMGREP_MISSING_MESSAGE) from error
    except subprocess.TimeoutExpired as error:
        raise RuntimeError("semgrep timed out after 600 seconds") from error

    if result.returncode not in {0, 1}:
        raise RuntimeError(result.stderr.strip() or "semgrep failed")

    return parse_semgrep_output(result.stdout)


def parse_semgrep_output(output: str) -> list[Finding]:
    """Parse the findings out of semgrep's JSON standard output.

    Args:
        output: semgrep's standard output from a ``--json`` run.

    Returns:
        One finding per object in the payload's ``results`` list; empty when the output is empty or the payload
        has no ``results`` list.

    Raises:
        RuntimeError: If the output is not JSON, whitespace alone included, or its JSON is not an object.
    """
    try:
        payload = json.loads(output or '{"results": []}')
    except json.JSONDecodeError as error:
        raise RuntimeError(f"semgrep printed output that is not JSON: {error}") from error

    if not isinstance(payload, dict):
        raise RuntimeError("semgrep printed JSON that is not an object")

    findings = payload.get("results", [])
    if not isinstance(findings, list):
        return []
    return [parse_finding(item) for item in findings if isinstance(item, dict)]


def read_semgrepignore(path: Path) -> str:
    """Read a ``.semgrepignore`` file.

    Returns:
        The file's text, or an empty string when it does not exist.
    """
    try:
        return path.read_text()
    except FileNotFoundError:
        return ""


def parse_semgrepignore(text: str) -> list[str]:
    """Return the ``.semgrepignore`` patterns the runner honors.

    Blank lines, comments, negations, directives and patterns with a test directory segment are dropped.
    """
    patterns = [line.strip() for line in text.splitlines()]
    return [
        pattern for pattern in patterns if pattern and pattern[0] not in "#!:" and not names_test_directory(pattern)
    ]


def names_test_directory(pattern: str) -> bool:
    """Return whether a gitignore-style pattern has a test directory segment."""
    return any(segment in TEST_DIRECTORY_NAMES for segment in pattern.split("/"))


def exclude_arguments(semgrepignore_text: str) -> list[str]:
    """Return semgrep exclude arguments for the default ignores and a consumer's ``.semgrepignore`` text."""
    patterns = [*DEFAULT_EXCLUDED_PATTERNS, *parse_semgrepignore(semgrepignore_text)]
    return [argument for pattern in patterns for argument in ("--exclude", pattern)]


def language_includes(language: Language) -> list[str]:
    """Return semgrep include arguments for one language mode."""
    if language == "python":
        return ["--include", "*.py"]
    if language == "ts":
        return ["--include", "*.ts", "--include", "*.tsx", "--include", "*.js", "--include", "*.jsx"]
    return []


def parse_finding(item: dict[str, Any]) -> Finding:
    """Convert a semgrep JSON result into a Finding.

    Returns:
        Structured finding with defaulted fields.
    """
    start = typed_mapping(item.get("start"))
    extra = typed_mapping(item.get("extra"))
    line_value = start.get("line", 1)

    return Finding(
        path=str(item.get("path", "")),
        line=line_value if isinstance(line_value, int) else 1,
        rule_id=str(item.get("check_id", "")),
        severity=str(extra.get("severity", "INFO")),
        message=str(extra.get("message", "")),
    )


def typed_mapping(value: object) -> dict[str, object]:
    """Return a string-key mapping when semgrep JSON gives one."""
    if isinstance(value, dict):
        return {str(key): item for key, item in value.items()}
    return {}
