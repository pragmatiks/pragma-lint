"""Integration tests of the dependency source hook run over manifests in a temporary repository."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from pragmatiks_lint.sources import POLICY_FOOTER, collect_report_lines, main


OUTSIDE = "resolves outside the repository"
"""Reason reported for a declared path that resolves outside the repository."""

NOT_WORKSPACE_OR_PATH = "is neither a workspace member nor a path inside the repository"
"""Reason reported for a uv source that is neither a workspace member nor a path."""

NOT_REGISTRY = "does not resolve from a registry"
"""Reason reported for a dependency on a URL, VCS or hosted git location."""

ALLOWED_MANIFESTS: tuple[tuple[str, str], ...] = (
    ("pyproject.toml", '[project]\nname = "member"\n'),
    ("pyproject.toml", "[tool.uv.sources]\npragma-api = { workspace = true }\n"),
    ("pyproject.toml", '[tool.uv.sources]\nshared = { path = "../shared", editable = true }\n'),
    ("pyproject.toml", '[tool.uv.sources]\nshared = [{ path = "../shared", marker = "sys_platform == \'linux\'" }]\n'),
    ("pyproject.toml", '[tool.uv.sources]\nliteral = { path = "~/pragma-sdk" }\n'),
    ("pyproject.toml", '[tool.uv.workspace]\nmembers = ["packages/*", "../shared"]\nexclude = ["packages/legacy"]\n'),
    ("pyproject.toml", '[tool.ty.environment]\nextra-paths = ["src", "../shared/src"]\n'),
    ("pyproject.toml", '[project]\ndependencies = ["pkg>=1", "pkg[extra]>=1; python_version >= \'3.13\'"]\n'),
    ("pyproject.toml", '[project]\ndependencies = ["pkg @ file:./vendor/pkg", "other @ ./vendor/other"]\n'),
    ("pyproject.toml", '[project]\ndependencies = ["pkg @ file:///${PROJECT_ROOT}/vendor/pkg"]\n'),
    ("pyproject.toml", '[project]\ndependencies = ["pkg @ ${PROJECT_ROOT}/../shared"]\n'),
    ("pyproject.toml", '[dependency-groups]\ndev = ["pytest>=9", { include-group = "lint" }]\nlint = ["ruff"]\n'),
    (
        "pyproject.toml",
        '[tool.uv]\ndev-dependencies = ["pytest>=9", "local @ ./vendor/local"]\n'
        'override-dependencies = ["pkg==1.0"]\nconstraint-dependencies = ["pkg<2", "shared @ file:../shared"]\n',
    ),
    ("pyproject.toml", '[build-system]\nrequires = ["hatchling>=1.27", "backend @ ../shared"]\n'),
    ("pyproject.toml", '[tool.uv]\nbuild-constraint-dependencies = ["setuptools<80", "backend @ ../shared"]\n'),
    ("pyproject.toml", '[project]\ndependencies = ["pkg @ vendor/pkg", "wheel @ pkg-1.0-py3-none-any.whl"]\n'),
    ("package.json", '{"dependencies": {"react": "^19.0.0", "lint": "workspace:*", "tilde": "~1.2.3"}}'),
    ("package.json", '{"devDependencies": {"shared": "file:../shared", "linked": "link:../shared"}}'),
    ("package.json", '{"dependencies": {"alias": "npm:react@19", "scoped": "npm:@scope/name@^1"}}'),
    ("package.json", '{"dependencies": {"jsr": "jsr:@std/path@^1", "tag": "latest", "range": ">=1.2 <2 || 3.x"}}'),
    ("package.json", '{"devDependencies": {"catalog": "catalog:", "named": "catalog:react19"}}'),
    ("package.json", '{"peerDependencies": {"shared": "../shared"}}'),
    ("package.json", '{"dependencies": {"home": "file:~/repository/packages/shared"}}'),
    ("package.json", '{"dependencies": {"scoped": "@scope/name", "nested": "vendor/packages/lint"}}'),
    ("package.json", '{"dependencies": {"tarball": "lint-1.0.0.tgz", "hidden": ".lint", "trailing": "owner/lint/"}}'),
    ("package.json", '{"dependencies": {"beta": "beta", "prerelease": "1.0.0-rc.1", "any": "*", "x": "1.x"}}'),
    ("package.json", '{"overrides": {"shared": "file:../../sibling"}, "resolutions": {"x": "link:../../sibling"}}'),
    ("package.json", "[]"),
    ("pnpm-workspace.yaml", ""),
    ("pnpm-workspace.yaml", "packages:\n  - packages/*\n  - '!packages/legacy'\n"),
    ("pnpm-workspace.yaml", "overrides:\n  shared: link:../shared\n  react: ^19.0.0\n  removed: '-'\n"),
    ("pnpm-workspace.yaml", "catalog:\n  react: ^19.0.0\n  shared: link:../shared\n"),
    ("pnpm-workspace.yaml", "catalogs:\n  react19:\n    react: ^19.0.0\n    shared: file:../shared\n"),
)
"""Manifests in ``packages/member`` that report nothing: workspace sources, registry specifiers and paths
inside the repository."""

DISALLOWED_MANIFESTS: tuple[tuple[str, str, str], ...] = (
    (
        "pyproject.toml",
        '[tool.uv.sources]\npragmatiks-sdk = { path = "../../../pragma-sdk", editable = true }\n',
        f'tool.uv.sources.pragmatiks-sdk.path = "../../../pragma-sdk" {OUTSIDE}',
    ),
    (
        "pyproject.toml",
        '[tool.ty.environment]\nextra-paths = ["../pragma-sdk/src"]\n',
        f'tool.ty.environment.extra-paths[0] = "../pragma-sdk/src" {OUTSIDE}',
    ),
    (
        "pyproject.toml",
        '[tool.uv.sources]\npragmatiks-sdk = [{ path = "../../pragma-sdk", marker = "python_version >= \'3.13\'" }]\n',
        f'tool.uv.sources.pragmatiks-sdk[0].path = "../../pragma-sdk" {OUTSIDE}',
    ),
    (
        "pyproject.toml",
        '[tool.uv.sources]\npragmatiks-sdk = { git = "https://github.com/pragmatiks/sdk" }\n',
        f'tool.uv.sources.pragmatiks-sdk = {{"git": "https://github.com/pragmatiks/sdk"}} {NOT_WORKSPACE_OR_PATH}',
    ),
    (
        "pyproject.toml",
        '[tool.uv.sources]\npragmatiks-sdk = { url = "https://example.com/sdk-1.0.0.whl" }\n',
        f'tool.uv.sources.pragmatiks-sdk = {{"url": "https://example.com/sdk-1.0.0.whl"}} {NOT_WORKSPACE_OR_PATH}',
    ),
    (
        "pyproject.toml",
        '[tool.uv.sources]\npragmatiks-sdk = { index = "internal" }\n',
        f'tool.uv.sources.pragmatiks-sdk = {{"index": "internal"}} {NOT_WORKSPACE_OR_PATH}',
    ),
    (
        "pyproject.toml",
        '[tool.uv.workspace]\nmembers = ["packages/*", "../pytarget"]\n',
        f'tool.uv.workspace.members[1] = "../pytarget" {OUTSIDE}',
    ),
    (
        "pyproject.toml",
        '[tool.uv.workspace]\nmembers = ["packages/*"]\nexclude = ["../*"]\n',
        f'tool.uv.workspace.exclude[0] = "../*" {OUTSIDE}',
    ),
    (
        "package.json",
        '{"devDependencies": {"@pragmatiks/lint": "file:../../pragma-lint/js"}}',
        f'devDependencies.@pragmatiks/lint = "file:../../pragma-lint/js" {OUTSIDE}',
    ),
    (
        "package.json",
        '{"dependencies": {"sibling": "link:../../sibling"}}',
        f'dependencies.sibling = "link:../../sibling" {OUTSIDE}',
    ),
    (
        "package.json",
        '{"optionalDependencies": {"sibling": "../../sibling"}}',
        f'optionalDependencies.sibling = "../../sibling" {OUTSIDE}',
    ),
    (
        "package.json",
        '{"dependencies": {"sdk": "file:~/pragma-sdk"}}',
        f'dependencies.sdk = "file:~/pragma-sdk" {OUTSIDE}',
    ),
    (
        "package.json",
        '{"dependencies": {"sdk": "~/pragma-sdk"}}',
        f'dependencies.sdk = "~/pragma-sdk" {OUTSIDE}',
    ),
    (
        "package.json",
        '{"devDependencies": {"sdk": "link:~/pragma-sdk"}}',
        f'devDependencies.sdk = "link:~/pragma-sdk" {OUTSIDE}',
    ),
    (
        "pnpm-workspace.yaml",
        "overrides:\n  '@pragmatiks/lint': link:../../pragma-lint/js\n",
        f'overrides.@pragmatiks/lint = "link:../../pragma-lint/js" {OUTSIDE}',
    ),
    (
        "pnpm-workspace.yaml",
        "packages:\n  - '.'\n  - ../target\n",
        f'packages[1] = "../target" {OUTSIDE}',
    ),
    (
        "pnpm-workspace.yaml",
        "packages:\n  - '!../target'\n",
        f'packages[0] = "!../target" {OUTSIDE}',
    ),
    (
        "pnpm-workspace.yaml",
        "catalog:\n  target: link:../target\n",
        f'catalog.target = "link:../target" {OUTSIDE}',
    ),
    (
        "pnpm-workspace.yaml",
        "catalogs:\n  react19:\n    target: file:../target\n",
        f'catalogs.react19.target = "file:../target" {OUTSIDE}',
    ),
    (
        "pnpm-workspace.yaml",
        "overrides:\n  sdk: ~/pragma-sdk\n",
        f'overrides.sdk = "~/pragma-sdk" {OUTSIDE}',
    ),
    (
        "package.json",
        '{"dependencies": {"sdk": "packages/../../pragma-sdk"}}',
        f'dependencies.sdk = "packages/../../pragma-sdk" {OUTSIDE}',
    ),
    (
        "package.json",
        '{"devDependencies": {"sdk": "pragmatiks/lint/../../../pragma-sdk"}}',
        f'devDependencies.sdk = "pragmatiks/lint/../../../pragma-sdk" {OUTSIDE}',
    ),
    (
        "package.json",
        '{"dependencies": {"sdk": "vendor/../../sdk-1.0.0.tgz"}}',
        f'dependencies.sdk = "vendor/../../sdk-1.0.0.tgz" {OUTSIDE}',
    ),
    (
        "package.json",
        '{"peerDependencies": {"sdk": "@scope/../../../pragma-sdk"}}',
        f'peerDependencies.sdk = "@scope/../../../pragma-sdk" {OUTSIDE}',
    ),
    (
        "pnpm-workspace.yaml",
        "catalog:\n  sdk: vendor/../../pragma-sdk\n",
        f'catalog.sdk = "vendor/../../pragma-sdk" {OUTSIDE}',
    ),
)
"""Manifests at the repository root, each with the one violation it reports: paths leaving the repository
and uv sources that are neither a workspace member nor a path."""

DISALLOWED_REQUIREMENTS: tuple[tuple[str, str], ...] = (
    (
        '[project]\ndependencies = ["pkg @ file:../../sibling"]\n',
        'project.dependencies[0] = "pkg @ file:../../sibling"',
    ),
    (
        '[project]\ndependencies = ["pkg @ file:///${PROJECT_ROOT}/../x"]\n',
        'project.dependencies[0] = "pkg @ file:///${PROJECT_ROOT}/../x"',
    ),
    ('[project]\ndependencies = ["pkg @ ../x"]\n', 'project.dependencies[0] = "pkg @ ../x"'),
    (
        "[project.optional-dependencies]\nlocal = [\"pkg[extra] @ file:../x ; python_version >= '3.13'\"]\n",
        "project.optional-dependencies.local[0] = \"pkg[extra] @ file:../x ; python_version >= '3.13'\"",
    ),
    (
        '[dependency-groups]\ndev = [{ include-group = "lint" }, "pkg @ ./../../x"]\n',
        'dependency-groups.dev[1] = "pkg @ ./../../x"',
    ),
    ('[tool.uv]\ndev-dependencies = ["pkg @ ../x"]\n', 'tool.uv.dev-dependencies[0] = "pkg @ ../x"'),
    (
        '[tool.uv]\noverride-dependencies = ["pkg @ file:../x"]\n',
        'tool.uv.override-dependencies[0] = "pkg @ file:../x"',
    ),
    (
        '[tool.uv]\nconstraint-dependencies = ["pkg @ ${PROJECT_ROOT}/../x"]\n',
        'tool.uv.constraint-dependencies[0] = "pkg @ ${PROJECT_ROOT}/../x"',
    ),
    ('[build-system]\nrequires = ["hatchling", "backend @ ../x"]\n', 'build-system.requires[1] = "backend @ ../x"'),
    (
        '[tool.uv]\nbuild-constraint-dependencies = ["setuptools @ file:../x"]\n',
        'tool.uv.build-constraint-dependencies[0] = "setuptools @ file:../x"',
    ),
    ('[project]\ndependencies = ["pkg @ vendor/../../x"]\n', 'project.dependencies[0] = "pkg @ vendor/../../x"'),
    (
        '[tool.uv]\nbuild-constraint-dependencies = ["setuptools @ vendor/../../x"]\n',
        'tool.uv.build-constraint-dependencies[0] = "setuptools @ vendor/../../x"',
    ),
)
"""``pyproject.toml`` contents at the repository root, each with the one PEP 508 direct reference it reports
as leaving the repository."""

REMOTE_REQUIREMENTS: tuple[str, ...] = (
    "pkg @ https://example.com/pkg-1.0.0-py3-none-any.whl",
    "pkg @ http://example.com/pkg-1.0.0.tar.gz",
    "pkg @ git+https://github.com/pragmatiks/pkg@v1.0.0",
    "pkg[extra] @ git+ssh://git@github.com/pragmatiks/pkg.git ; python_version >= '3.13'",
    "pkg @ git+file:///srv/pkg",
    "pkg @ hg+https://example.com/pkg",
    "pkg @ svn+https://example.com/pkg",
    "pkg @ bzr+https://example.com/pkg",
)
"""PEP 508 direct references to URL and VCS locations."""

REQUIREMENT_LIST_TABLES: tuple[tuple[str, str], ...] = (
    ("[project]\ndependencies = [{requirement}]\n", "project.dependencies[0]"),
    ("[project.optional-dependencies]\nremote = [{requirement}]\n", "project.optional-dependencies.remote[0]"),
    ('[dependency-groups]\ndev = [{{ include-group = "lint" }}, {requirement}]\n', "dependency-groups.dev[1]"),
    ("[tool.uv]\ndev-dependencies = [{requirement}]\n", "tool.uv.dev-dependencies[0]"),
    ("[tool.uv]\noverride-dependencies = [{requirement}]\n", "tool.uv.override-dependencies[0]"),
    ("[tool.uv]\nconstraint-dependencies = [{requirement}]\n", "tool.uv.constraint-dependencies[0]"),
    ("[tool.uv]\nbuild-constraint-dependencies = [{requirement}]\n", "tool.uv.build-constraint-dependencies[0]"),
    ('[build-system]\nrequires = ["hatchling", {requirement}]\n', "build-system.requires[1]"),
)
"""Templates placing one requirement in each ``pyproject.toml`` requirement list, each with the key path
the requirement reports under."""

REMOTE_SPECIFIERS: tuple[str, ...] = (
    "git+https://github.com/pragmatiks/lint.git#v1.0.0",
    "git+ssh://git@github.com/pragmatiks/lint.git",
    "git://github.com/pragmatiks/lint.git",
    "github:pragmatiks/lint#main",
    "gitlab:pragmatiks/lint",
    "bitbucket:pragmatiks/lint",
    "gist:11081aaa281",
    "https://example.com/lint-1.0.0.tgz",
    "http://example.com/lint-1.0.0.tgz",
    "git@github.com:pragmatiks/lint.git",
    "pragmatiks/lint",
    "pragmatiks/lint#semver:^1.0.0",
)
"""Git, hosted git and tarball package specifiers."""

SPECIFIER_MAPS: tuple[tuple[str, str, str], ...] = (
    ("package.json", '{{"dependencies": {{"lint": "{specifier}"}}}}', "dependencies.lint"),
    ("package.json", '{{"devDependencies": {{"lint": "{specifier}"}}}}', "devDependencies.lint"),
    ("package.json", '{{"optionalDependencies": {{"lint": "{specifier}"}}}}', "optionalDependencies.lint"),
    ("package.json", '{{"peerDependencies": {{"lint": "{specifier}"}}}}', "peerDependencies.lint"),
    ("pnpm-workspace.yaml", "catalog:\n  lint: '{specifier}'\n", "catalog.lint"),
    ("pnpm-workspace.yaml", "catalogs:\n  next:\n    lint: '{specifier}'\n", "catalogs.next.lint"),
    ("pnpm-workspace.yaml", "overrides:\n  lint: '{specifier}'\n", "overrides.lint"),
)
"""Templates placing one specifier in each package specifier map, each with its manifest file name and
the key path the specifier reports under."""

TREE_REPORTS: dict[tuple[str, str | bytes | None], list[str]] = {
    ("pyproject.toml", '[tool.uv.sources]\npragmatiks-sdk = { path = "<home>/pragma-sdk", editable = true }\n'): [
        f'tool.uv.sources.pragmatiks-sdk.path = "<home>/pragma-sdk" {OUTSIDE}'
    ],
    ("pyproject.toml", '[tool.uv.sources]\nshared = { path = "<home>/repository/packages/shared" }\n'): [],
    ("pyproject.toml", '[project]\ndependencies = ["pragmatiks-sdk @ file://<home>/pragma-sdk"]\n'): [
        f'project.dependencies[0] = "pragmatiks-sdk @ file://<home>/pragma-sdk" {OUTSIDE}'
    ],
    ("pyproject.toml", '[project]\ndependencies = ["pragmatiks-sdk @ <home>/pragma-sdk"]\n'): [
        f'project.dependencies[0] = "pragmatiks-sdk @ <home>/pragma-sdk" {OUTSIDE}'
    ],
    ("pyproject.toml", '[project]\ndependencies = ["shared @ file://<home>/repository/packages/shared"]\n'): [],
    ("pyproject.toml", '[tool.uv.sources]\npragmatiks-sdk = { path = "vendor-sdk" }\n'): [
        f'tool.uv.sources.pragmatiks-sdk.path = "vendor-sdk" {OUTSIDE}'
    ],
    ("pyproject.toml", '[project]\ndependencies = ["pragmatiks-sdk @ vendor-sdk"]\n'): [
        f'project.dependencies[0] = "pragmatiks-sdk @ vendor-sdk" {OUTSIDE}'
    ],
    ("package.json", '{"dependencies": {"sdk": "sdk-1.0.0.tgz"}}'): [f'dependencies.sdk = "sdk-1.0.0.tgz" {OUTSIDE}'],
    ("pyproject.toml", '[tool.uv.sources]\npragma-cli = { path = "../pragma-cli" }\n'): [
        f'tool.uv.sources.pragma-cli.path = "../pragma-cli" {OUTSIDE}'
    ],
    ("pyproject.toml", b"[tool.uv.sources\n"): [
        "cannot parse: Expected ']' at the end of a table declaration (at line 1, column 17)"
    ],
    ("package.json", b'{"dependencies": '): ["cannot parse: Expecting value: line 1 column 18 (char 17)"],
    ("pnpm-workspace.yaml", b"overrides: [unclosed\n"): [
        'cannot parse: while parsing a flow sequence in "<unicode string>", line 1, column 12: overrides: [unclosed'
        " ^ expected ',' or ']', but got '<stream end>' in \"<unicode string>\", line 2, column 1: ^"
    ],
    ("pyproject.toml", b"\xff\xfe invalid utf-8"): [
        "cannot parse: 'utf-8' codec can't decode byte 0xff in position 0: invalid start byte"
    ],
    ("requirements.txt", b"pragmatiks-sdk\n"): [
        "cannot parse: not a pyproject.toml, package.json or pnpm-workspace.yaml file"
    ],
    ("package.json", None): ["cannot read: No such file or directory"],
}
"""Manifests at the repository root whose report depends on the tree on disk (absolute paths under the home
directory, written ``<home>``, symlinks to the sibling checkout, a missing sibling) or on the file itself
(unparsable, unsupported or missing, ``None``), each with the lines it reports."""

REPORTS: dict[tuple[str, str, str | bytes | None], list[str]] = {
    **{("packages/member", file_name, content): [] for file_name, content in ALLOWED_MANIFESTS},
    **{(".", file_name, content): [expected] for file_name, content, expected in DISALLOWED_MANIFESTS},
    **{(".", "pyproject.toml", content): [f"{expected} {OUTSIDE}"] for content, expected in DISALLOWED_REQUIREMENTS},
    **{
        (".", "pyproject.toml", template.format(requirement=json.dumps(requirement))): [
            f"{key_path} = {json.dumps(requirement)} {NOT_REGISTRY}"
        ]
        for requirement in REMOTE_REQUIREMENTS
        for template, key_path in REQUIREMENT_LIST_TABLES
    },
    **{
        (".", file_name, template.format(specifier=specifier)): [f"{key_path} = {json.dumps(specifier)} {NOT_REGISTRY}"]
        for specifier in REMOTE_SPECIFIERS
        for file_name, template, key_path in SPECIFIER_MAPS
    },
    **{(".", file_name, content): report_lines for (file_name, content), report_lines in TREE_REPORTS.items()},
}
"""A manifest's directory relative to the repository root, its file name and content, each with the lines it
reports without the leading manifest path."""

RUNS: dict[tuple[tuple[str, str], ...], tuple[int, str]] = {
    (("package.json", '{"dependencies": {"react": "^19.0.0", "lint": "workspace:*"}}'),): (0, ""),
    (
        ("package.json", '{"dependencies": {"lint": "github:pragmatiks/lint"}}'),
        ("pyproject.toml", '[build-system]\nrequires = ["b @ git+https://x.test/b"]\n'),
    ): (
        1,
        f'<directory>/package.json: dependencies.lint = "github:pragmatiks/lint" {NOT_REGISTRY}\n'
        f'<directory>/pyproject.toml: build-system.requires[0] = "b @ git+https://x.test/b" {NOT_REGISTRY}\n'
        f"{POLICY_FOOTER}\n",
    ),
}
"""The manifests a run checks, in order, as a file name and content, each with the run's exit code and printed
output, the run's directory shown as ``<directory>``."""


def create_repository(home_directory: Path) -> Path:
    """Create a repository with two member packages beside a sibling checkout, and symlinks to the sibling.

    Args:
        home_directory: Directory to create the repository and the sibling checkout ``pragma-sdk`` in.

    Returns:
        The repository root, holding ``packages/member``, ``packages/shared`` and the symlinks ``vendor-sdk`` and
        ``sdk-1.0.0.tgz`` to the sibling checkout.
    """
    repository_root = home_directory / "repository"
    (repository_root / "packages" / "member").mkdir(parents=True)
    (repository_root / "packages" / "shared").mkdir()
    (home_directory / "pragma-sdk").mkdir()
    (repository_root / "vendor-sdk").symlink_to(home_directory / "pragma-sdk")
    (repository_root / "sdk-1.0.0.tgz").symlink_to(home_directory / "pragma-sdk")
    return repository_root


def describe_report(home_directory: Path, key: tuple[str, str, str | bytes | None]) -> list[str]:
    """Describe what checking one manifest in a fresh repository reports.

    Args:
        home_directory: Directory to create the repository in, which ``~/`` expands to.
        key: The manifest's directory relative to the repository root, its file name and its content: text with
            ``<home>`` standing for the home directory, raw bytes, or ``None`` to leave the manifest missing.

    Returns:
        The report lines without the leading manifest path, the home directory shown as ``<home>``.
    """
    location, file_name, content = key
    repository_root = create_repository(home_directory)
    manifest_path = repository_root / location / file_name
    if isinstance(content, str):
        manifest_path.write_text(content.replace("<home>", str(home_directory)))
    if isinstance(content, bytes):
        manifest_path.write_bytes(content)

    return [
        line.removeprefix(f"{manifest_path}: ").replace(str(home_directory), "<home>")
        for line in collect_report_lines(str(manifest_path), repository_root, home_directory)
    ]


def describe_run(
    directory: Path, manifests: tuple[tuple[str, str], ...], capsys: pytest.CaptureFixture[str]
) -> tuple[int, str]:
    """Describe what running the hook over the given manifests gives.

    Args:
        directory: Directory to write the manifests in.
        manifests: Each manifest's file name and content.
        capsys: The pytest fixture capturing what the hook prints.

    Returns:
        The hook's exit code and its printed output, the directory shown as ``<directory>``.
    """
    directory.mkdir()
    for file_name, content in manifests:
        (directory / file_name).write_text(content)

    exit_code = main([str(directory / file_name) for file_name, _ in manifests])

    return exit_code, capsys.readouterr().out.replace(str(directory), "<directory>")


def test_manifests_checked(tmp_path: Path) -> None:
    """Paths leaving the repository, through symlinks or ``~/`` included, and non-registry sources are reported."""
    assert {key: describe_report(tmp_path / f"home{index}", key) for index, key in enumerate(REPORTS)} == REPORTS


def test_hook_run(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """Reported manifests fail the run with the footer; registry dependencies alone pass silently."""
    assert {
        manifests: describe_run(tmp_path / f"run{index}", manifests, capsys) for index, manifests in enumerate(RUNS)
    } == RUNS
