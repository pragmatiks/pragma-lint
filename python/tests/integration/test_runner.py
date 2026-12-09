"""Integration tests of running semgrep commands and of scanning a tree with the bundled rules."""

from __future__ import annotations

import sys
from pathlib import Path

from pragmatiks_lint._rules import bundled_rules_directory
from pragmatiks_lint.findings import Finding
from pragmatiks_lint.runner import SEMGREP_MISSING_MESSAGE, build_semgrep_command, read_semgrepignore, run_semgrep


SEMGREP_RESULT = (
    '{"results": [{"path": "src/module.py", "start": {"line": 3}, "check_id": "pra-srp-and-or-name",'
    ' "extra": {"severity": "ERROR", "message": "Split it."}}]}'
)
"""Standard output of a semgrep run that reports one finding."""

RUNS: dict[tuple[str, ...], list[Finding] | str] = {
    (sys.executable, "-c", f"import sys; print({SEMGREP_RESULT!r}); sys.exit(1)"): [
        Finding(path="src/module.py", line=3, rule_id="pra-srp-and-or-name", severity="ERROR", message="Split it.")
    ],
    (sys.executable, "-c", "print('Traceback')"): (
        "semgrep printed output that is not JSON: Expecting value: line 1 column 1 (char 0)"
    ),
    (sys.executable, "-c", "import sys; sys.stderr.write(' boom\\n'); sys.exit(2)"): "boom",
    (sys.executable, "-c", "import sys; sys.exit(7)"): "semgrep failed",
    ("/nonexistent/semgrep", "--json"): SEMGREP_MISSING_MESSAGE,
}
"""Commands standing in for semgrep, each with the findings collected from it or the error it raises."""

VIOLATING_NAME = 'def build_and_save() -> None:\n    """Build."""\n'
"""Python source whose function name breaks the single responsibility rule."""

DEEP_ENVIRONMENT_READ = 'import os\n\nTOKEN = os.environ["TOKEN"]\n'
"""Python source reading an environment variable at module level."""

TREE: dict[str, str] = {
    **{
        f"{directory}/srp.py": VIOLATING_NAME
        for directory in ("src", "tests", "test", "generated", "build", "node_modules", ".venv")
    },
    "src/settings.py": DEEP_ENVIRONMENT_READ,
    "src/service.py": DEEP_ENVIRONMENT_READ,
    ".semgrepignore": "tests/\n/test\ngenerated/\n",
}
"""Files of the scanned tree, keyed by their path relative to its root."""

SCANNED_FINDINGS = {
    ("src/service.py", "pra-env-read-deep"),
    ("src/srp.py", "pra-srp-and-or-name"),
    ("test/srp.py", "pra-srp-and-or-name"),
    ("tests/srp.py", "pra-srp-and-or-name"),
}
"""Relative path and rule id of every finding the scan of the tree reports."""


def describe_run(command: tuple[str, ...]) -> list[Finding] | str:
    """Describe what running one command as semgrep gives.

    Args:
        command: The command's arguments, executable first.

    Returns:
        The findings collected from the command, or the message of the error it raises.
    """
    try:
        return run_semgrep(list(command))
    except RuntimeError as error:
        return str(error)


def test_semgrep_run() -> None:
    """Findings come from a 0 or 1 exit; a missing executable, another exit or non-JSON output raises."""
    assert {command: describe_run(command) for command in RUNS} == RUNS


def test_tree_scanned(tmp_path: Path) -> None:
    """Test directories are scanned, ignored and default-excluded ones are not, settings may read the environment."""
    for relative_path, text in TREE.items():
        (tmp_path / relative_path).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / relative_path).write_text(text)

    with bundled_rules_directory() as rules_directory:
        command = build_semgrep_command(
            rules_directory, read_semgrepignore(tmp_path / ".semgrepignore"), "python", [tmp_path]
        )
        findings = run_semgrep(command)

    assert {
        (Path(finding.path).relative_to(tmp_path).as_posix(), finding.rule_id.rpartition(".")[2])
        for finding in findings
    } == SCANNED_FINDINGS
