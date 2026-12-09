"""Unit tests of which semgrep findings block."""

from __future__ import annotations

from pragmatiks_lint.findings import Finding


BLOCKERS: dict[str, bool] = {
    "ERROR": True,
    "WARNING": False,
    "INFO": False,
    "error": False,
    "": False,
}
"""Semgrep severities, each with whether a finding of that severity blocks."""


def test_blocking_severities() -> None:
    """Only a finding of severity ERROR blocks."""
    assert {
        severity: Finding(path="src/module.py", line=1, rule_id="pra-rule", severity=severity, message="").is_blocker
        for severity in BLOCKERS
    } == BLOCKERS
