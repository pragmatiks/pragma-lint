"""Tests for the pragma-cli plugin app."""

from __future__ import annotations

from importlib.metadata import entry_points
from pathlib import Path

import pytest
import typer
from typer.testing import CliRunner

from pragmatiks_lint import list_rules, run_check
from pragmatiks_lint.cli import app


def test_cli_app_exposes_check_and_rules() -> None:
    """Verify the plugin exports the expected Typer command surface."""
    assert isinstance(app, typer.Typer)
    assert any(command.name == "check" for command in app.registered_commands)
    assert any(group.name == "rules" for group in app.registered_groups)


def test_cli_invokes_check_and_rules_list() -> None:
    """Verify CLI commands route to the library runner and rule discovery."""
    runner = CliRunner()
    target_path = Path(__file__).parents[2] / "rules" / "pra_srp_and_or_name.py"
    findings = run_check([target_path])

    check_result = runner.invoke(app, ["check", str(target_path)])

    assert check_result.exit_code == (1 if any(finding.is_blocker for finding in findings) else 0)
    assert "pra-srp-and-or-name" in check_result.stdout

    rules_result = runner.invoke(app, ["rules", "list"])

    assert rules_result.exit_code == 0
    for rule_id in list_rules():
        assert rule_id in rules_result.stdout


def test_pragma_commands_entry_point_loads_cli_app() -> None:
    """Verify editable installs expose the pragma.commands plugin entry point."""
    lint_entry_point = next(
        entry_point for entry_point in entry_points(group="pragma.commands") if entry_point.name == "lint"
    )

    assert lint_entry_point.value == "pragmatiks_lint.cli:app"
    assert lint_entry_point.load() is app


def test_run_check_names_the_check_extra_without_semgrep(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify run_check names the ``pragmatiks-lint[check]`` extra when no semgrep executable is on PATH."""
    monkeypatch.setenv("PATH", str(tmp_path))

    with pytest.raises(RuntimeError, match=r"pragmatiks-lint\[check\]"):
        run_check([tmp_path])


def test_run_check_scans_tests_directories(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify run_check scans test directories a ``.semgrepignore`` lists and honors its other entries."""
    source = (Path(__file__).parents[2] / "rules" / "pra_srp_and_or_name.py").read_text()
    for directory in ("tests", "test", "generated", "src", "build", "node_modules", ".venv"):
        (tmp_path / directory).mkdir()
        (tmp_path / directory / "srp_violation.py").write_text(source)
    (tmp_path / ".semgrepignore").write_text("tests/\n/test\ngenerated/\n")
    monkeypatch.chdir(tmp_path)

    scanned = {Path(finding.path).parent.name for finding in run_check([tmp_path], language="python")}

    assert {"tests", "test", "src"} <= scanned
    assert scanned.isdisjoint({"generated", "build", "node_modules", ".venv"})
