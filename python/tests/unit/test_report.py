"""Unit tests for printing a check's report and mapping it to a hook exit status."""

from __future__ import annotations

from typing import TYPE_CHECKING

from pragmatiks_lint.report import print_report


if TYPE_CHECKING:
    import pytest


def test_print_report_stays_silent_for_an_empty_report(capsys: pytest.CaptureFixture[str]) -> None:
    """An empty report prints nothing, not even the policy footer, and exits 0."""
    assert print_report([], "policy footer") == 0
    assert capsys.readouterr().out == ""


def test_print_report_fails_with_findings_above_the_footer(capsys: pytest.CaptureFixture[str]) -> None:
    """A report with findings prints them in order, then the policy footer, and exits 1."""
    assert print_report(["first finding", "second finding"], "policy footer") == 1
    assert capsys.readouterr().out == "first finding\nsecond finding\npolicy footer\n"
