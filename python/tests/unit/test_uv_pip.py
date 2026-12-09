"""Unit tests of which files the uv pip check reads and where it finds uv pip in their text."""

from __future__ import annotations

from pragmatiks_lint.uv_pip import find_uv_pip, is_checked_path


CHECKED_PATHS: dict[str, bool] = {
    "mise.toml": True,
    "mise.production.toml": True,
    ".mise.toml": True,
    ".mise/config.toml": True,
    "packages/api/mise.toml": True,
    ".mise/tasks/install": True,
    "mise-tasks/build": True,
    "tasks/python.toml": True,
    "scripts/tasks/js_pack.sh": True,
    "scripts/release.py": True,
    ".github/workflows/ci.yaml": True,
    "Dockerfile": True,
    "deploy/Dockerfile.runtime": True,
    "deploy/runner.Dockerfile": True,
    "tools/setup.bash": True,
    "tools\\setup.SH": True,
    "README.md": False,
    "docs/patterns/dependency-resolution.md": False,
    "scripts/README.md": False,
    "tasks/notes.txt": False,
    ".github/workflows/README.rst": False,
    ".github/README.mdx": False,
    "pyproject.toml": False,
    "src/pragmatiks_lint/uv_pip.py": False,
    "config.toml": False,
    "docs/mise.md": False,
    "github/workflows/ci.yaml": False,
}
"""File paths relative to the repository root, each with whether the check reads it."""

FINDINGS: dict[str, list[tuple[int, str]]] = {
    '[tasks.install]\nrun = "uv pip install -e ."\n': [(2, 'run = "uv pip install -e ."')],
    "FROM python:3.13\nRUN uv pip install --system pkg\n": [(2, "RUN uv pip install --system pkg")],
    "steps:\n  - run: 'uv  pip sync requirements.txt'\n": [(2, "- run: 'uv  pip sync requirements.txt'")],
    "#!/bin/sh\nuv \\\n  pip install pkg\n": [(2, "uv \\")],
    "#!/bin/sh\nuv \\\r\n  pip install pkg\n": [(2, "uv \\")],
    'run = ["uv\tpip list"]\n': [(1, 'run = ["uv\tpip list"]')],
    "uv pip list && uv pip check\nuv pip freeze\n": [
        (1, "uv pip list && uv pip check"),
        (1, "uv pip list && uv pip check"),
        (2, "uv pip freeze"),
    ],
    "echo start\x0cpage\nuv pip install pkg\n": [(2, "uv pip install pkg")],
    'run = "uv pipx install x"\n': [],
    'run = "uv add pkg"\n': [],
    'run = "my-uv pip install"\n': [],
    'run = "uv pip-tools"\n': [],
    'run = "uv\\npip"\n': [],
    "uv\npip install pkg\n": [],
}
"""File texts, each with the line number and stripped line of every uv pip in it, in file order."""


def test_checked_paths_classified() -> None:
    """A mise configuration, container build, shell script or non-prose command directory file is checked."""
    assert {path: is_checked_path(path) for path in CHECKED_PATHS} == CHECKED_PATHS


def test_uv_pip_found() -> None:
    """A ``uv pip`` split by blanks or a line continuation is found on the line it starts, however lines break."""
    assert {text: find_uv_pip(text) for text in FINDINGS} == FINDINGS
