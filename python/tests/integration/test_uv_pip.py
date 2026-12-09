"""Integration tests of the ``uv pip`` hook run over files in a temporary directory."""

from __future__ import annotations

from pathlib import Path

import pytest

from pragmatiks_lint.uv_pip import POLICY_FOOTER, main


RUNS: dict[tuple[tuple[str, bytes | None], ...], tuple[int, str]] = {
    (("README.md", b"Never run uv pip install.\n"), ("mise.toml", b'[tasks.install]\nrun = "uv sync"\n')): (0, ""),
    (
        ("Dockerfile", b"FROM python\nRUN uv pip install pkg\n"),
        ("scripts/binary", b"\xff\xfe uv pip install pkg\n"),
        ("tasks/missing.sh", None),
    ): (
        1,
        "<directory>/Dockerfile:2: uv pip is forbidden: RUN uv pip install pkg\n"
        "<directory>/tasks/missing.sh: cannot read: No such file or directory\n"
        f"{POLICY_FOOTER}\n",
    ),
}
"""The files a run gets, in order, as a path relative to the run's directory and its content, ``None`` for a missing
file, each with the run's exit code and printed output, the run's directory shown as ``<directory>``."""


def describe_run(
    directory: Path, files: tuple[tuple[str, bytes | None], ...], capsys: pytest.CaptureFixture[str]
) -> tuple[int, str]:
    """Describe what running the hook over the given files gives.

    Args:
        directory: Directory to write the files in.
        files: Each file's path relative to the directory and its content, ``None`` to leave the file missing.
        capsys: The pytest fixture capturing what the hook prints.

    Returns:
        The hook's exit code and its printed output, the directory shown as ``<directory>``.
    """
    for relative_path, content in files:
        file_path = directory / relative_path
        file_path.parent.mkdir(parents=True, exist_ok=True)
        if content is not None:
            file_path.write_bytes(content)

    exit_code = main([str(directory / relative_path) for relative_path, _ in files])

    return exit_code, capsys.readouterr().out.replace(str(directory), "<directory>")


def test_command_files_checked(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """Checked files with uv pip or that cannot be read fail with the footer; prose and non-UTF-8 files are skipped."""
    assert {files: describe_run(tmp_path / f"run{index}", files, capsys) for index, files in enumerate(RUNS)} == RUNS
