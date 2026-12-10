"""Integration tests of the rule target check run over rules directories under ``tmp_path``."""

from __future__ import annotations

from pathlib import Path

import pytest

from check_rule_targets import POLICY_FOOTER, collect_report_lines, main


PYTHON_RULE = b"rules:\n  - id: pra-rule\n    languages: [python]\n"
"""A rule file whose one rule serves Python."""

PYTHON_TARGET = b"# ruleid: pra-rule\nbad()\n# ok: pra-rule\ngood()\n"
"""A Python target that scores ``pra-rule`` both ways."""

RULES_DIRECTORY: tuple[tuple[str, bytes | None], ...] = (
    ("absent.yml", b"rules:\n  - id: pra-absent\n    languages: [python, javascript]\n"),
    ("binary.yml", b"\xff\xfe"),
    ("broken.yml", b"rules: [\n"),
    ("cobol.yml", b"rules:\n  - id: pra-cobol\n    languages: [cobol]\n"),
    ("folder.yml", None),
    ("nested", None),
    ("orphan.py", PYTHON_TARGET),
    ("partial.yml", PYTHON_RULE),
    ("partial.py", b"# ruleid: pra-rule\nbad()\n"),
    ("rule.yml", PYTHON_RULE),
    ("rule.py", PYTHON_TARGET),
    (".hidden", b"notes\n"),
)
"""The entries of a rules directory with a problem of every kind, as a name and the file's content, ``None`` for a
directory."""

RULES_DIRECTORY_REPORT = [
    "binary.yml: cannot parse: 'utf-8' codec can't decode byte 0xff in position 0: invalid start byte",
    "broken.yml: cannot parse: while parsing a flow node expected the node content, but found '<stream end>' in"
    ' "<unicode string>", line 2, column 1: ^',
    "cobol.yml: pra-cobol language cobol has no target suffix",
    "folder.yml: cannot parse: [Errno 21] Is a directory: '<directory>/folder.yml'",
    "absent.yml: pra-absent needs absent.js",
    "absent.yml: pra-absent needs absent.py",
    "partial.py: pra-rule has no ok: annotation",
    "orphan.py: no rule in orphan.yml needs this target",
]
"""The report lines of ``RULES_DIRECTORY``, the directory shown as ``<directory>``: rule files first, then targets,
then files no rule needs."""

RUNS: dict[tuple[tuple[str, bytes | None], ...], tuple[int, str]] = {
    (("rule.yml", PYTHON_RULE), ("rule.py", PYTHON_TARGET)): (0, ""),
    (("rule.yml", PYTHON_RULE),): (1, f"rule.yml: pra-rule needs rule.py\n{POLICY_FOOTER}\n"),
}
"""The entries of a rules directory, each with the check's exit code and printed output."""


def write_entries(directory: Path, entries: tuple[tuple[str, bytes | None], ...]) -> None:
    """Write the entries of a rules directory.

    Args:
        directory: The rules directory to create.
        entries: Each entry's name and the file's content, ``None`` for a directory.
    """
    directory.mkdir(parents=True)
    for name, content in entries:
        if content is None:
            (directory / name).mkdir()
        else:
            (directory / name).write_bytes(content)


def test_rules_directory_problems_reported(tmp_path: Path) -> None:
    """Rule files that fail to parse or need absent or unscored targets, and targets no rule needs, are reported."""
    write_entries(tmp_path / "rules", RULES_DIRECTORY)

    report_lines = collect_report_lines(tmp_path / "rules")

    assert [line.replace(str(tmp_path / "rules"), "<directory>") for line in report_lines] == RULES_DIRECTORY_REPORT


def test_rules_directory_checked(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """A clean rules directory prints nothing and exits 0; a problem prints its line and the policy footer, exit 1."""
    outcomes = {}
    for index, entries in enumerate(RUNS):
        write_entries(tmp_path / f"rules{index}", entries)
        exit_code = main([str(tmp_path / f"rules{index}")])
        outcomes[entries] = (exit_code, capsys.readouterr().out)

    assert outcomes == RUNS
