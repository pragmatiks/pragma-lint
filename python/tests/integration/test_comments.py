"""Integration tests of the no-comments hook run over Python files in a temporary directory."""

from __future__ import annotations

from pathlib import Path

import pytest

from pragmatiks_lint.comments import POLICY_FOOTER, main


RUNS: dict[tuple[bytes | None, ...], tuple[int, str]] = {
    (b"#!/usr/bin/env python\nvalue = 1  # noqa: E501\n", b'text = "# not a comment"\n'): (0, ""),
    (b'value = """unterminated\n', b"value = 1\nother = 2  # planted\n", None): (
        1,
        "<directory>/module0.py: cannot tokenize: EOF in multi-line string\n"
        "<directory>/module1.py:2: # planted\n"
        "<directory>/module2.py: cannot read: No such file or directory\n"
        f"{POLICY_FOOTER}\n",
    ),
    (b"# -*- coding: nonexistent -*-\nvalue = 1\n",): (
        1,
        "<directory>/module0.py: cannot tokenize: unknown encoding for '<directory>/module0.py': nonexistent\n"
        f"{POLICY_FOOTER}\n",
    ),
}
"""The sources of the files a run checks, in order, ``None`` for a missing file, each with the run's exit code and
printed output, the run's directory shown as ``<directory>``."""


def describe_run(
    directory: Path, sources: tuple[bytes | None, ...], capsys: pytest.CaptureFixture[str]
) -> tuple[int, str]:
    """Describe what running the hook over files with the given sources gives.

    Args:
        directory: Directory to write the files in, named ``module<n>.py`` in order.
        sources: The source of each file, ``None`` to leave the file missing.
        capsys: The pytest fixture capturing what the hook prints.

    Returns:
        The hook's exit code and its printed output, the directory shown as ``<directory>``.
    """
    directory.mkdir()
    file_paths = [directory / f"module{number}.py" for number in range(len(sources))]
    for file_path, source in zip(file_paths, sources, strict=True):
        if source is not None:
            file_path.write_bytes(source)

    exit_code = main([str(file_path) for file_path in file_paths])

    return exit_code, capsys.readouterr().out.replace(str(directory), "<directory>")


def test_python_files_checked(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """Disallowed comments and unreadable or untokenizable files are reported with the footer and fail the run."""
    assert {
        sources: describe_run(tmp_path / f"run{index}", sources, capsys) for index, sources in enumerate(RUNS)
    } == RUNS
