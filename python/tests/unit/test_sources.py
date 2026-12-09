"""Unit tests of collecting a manifest's declarations and of judging resolved declarations."""

from __future__ import annotations

import datetime
from pathlib import Path

import yaml

from pragmatiks_lint.sources import (
    Declaration,
    DeclaredPath,
    RejectedSource,
    RemoteReference,
    collect_manifest_declarations,
    is_violation,
)


MANIFEST_DIRECTORY = Path("/repository/packages/member")
"""Directory the manifests are collected from, which ``${PROJECT_ROOT}`` expands to."""

HOME_DIRECTORY = Path("/home/user")
"""Directory a ``~/`` specifier location expands to."""

REPOSITORY_ROOT = Path("/repository")
"""Repository root the declarations are judged against."""

COLLECTIONS: dict[tuple[str, str], list[Declaration] | str] = {
    (
        "pyproject.toml",
        "[tool.uv.sources]\n"
        "api = { workspace = true }\n"
        'shared = { path = "../shared", editable = true }\n'
        "sdk = [{ path = \"../../sdk\", marker = \"sys_platform == 'linux'\" }, \"bare\"]\n"
        'remote = { git = "https://x.test/sdk" }\n',
    ): [
        DeclaredPath(key_path="tool.uv.sources.shared.path", value="../shared", path=Path("../shared")),
        DeclaredPath(key_path="tool.uv.sources.sdk[0].path", value="../../sdk", path=Path("../../sdk")),
        RejectedSource(key_path="tool.uv.sources.sdk[1]", source="bare"),
        RejectedSource(key_path="tool.uv.sources.remote", source={"git": "https://x.test/sdk"}),
    ],
    (
        "pyproject.toml",
        '[tool.uv.workspace]\nmembers = ["packages/*", 7, "../pytarget"]\nexclude = ["../*"]\n'
        '[tool.ty.environment]\nextra-paths = ["src"]\n',
    ): [
        DeclaredPath(key_path="tool.uv.workspace.members[0]", value="packages/*", path=Path("packages/*")),
        DeclaredPath(key_path="tool.uv.workspace.members[2]", value="../pytarget", path=Path("../pytarget")),
        DeclaredPath(key_path="tool.uv.workspace.exclude[0]", value="../*", path=Path("../*")),
        DeclaredPath(key_path="tool.ty.environment.extra-paths[0]", value="src", path=Path("src")),
    ],
    (
        "pyproject.toml",
        '[project]\ndependencies = ["pkg>=1", 7, "url @ file:///repository/vendor/url", "relative @ ./vendor/relative",'
        ' "bare @ vendor/bare", "root @ ${PROJECT_ROOT}/../x",'
        " \"remote[extra] @ git+https://x.test/remote ; python_version >= '3.13'\"]\n",
    ): [
        DeclaredPath(
            key_path="project.dependencies[2]",
            value="url @ file:///repository/vendor/url",
            path=Path("/repository/vendor/url"),
        ),
        DeclaredPath(
            key_path="project.dependencies[3]", value="relative @ ./vendor/relative", path=Path("vendor/relative")
        ),
        DeclaredPath(key_path="project.dependencies[4]", value="bare @ vendor/bare", path=Path("vendor/bare")),
        DeclaredPath(
            key_path="project.dependencies[5]",
            value="root @ ${PROJECT_ROOT}/../x",
            path=Path("/repository/packages/member/../x"),
        ),
        RemoteReference(
            key_path="project.dependencies[6]",
            value="remote[extra] @ git+https://x.test/remote ; python_version >= '3.13'",
        ),
    ],
    (
        "pyproject.toml",
        '[project.optional-dependencies]\nextra = ["a @ https://x.test/a"]\n'
        '[dependency-groups]\ndev = [{ include-group = "lint" }, "b @ https://x.test/b"]\n'
        '[tool.uv]\ndev-dependencies = ["c @ https://x.test/c"]\noverride-dependencies = ["d @ https://x.test/d"]\n'
        'constraint-dependencies = ["e @ https://x.test/e"]\nbuild-constraint-dependencies = ["f @ https://x.test/f"]\n'
        '[build-system]\nrequires = ["g @ https://x.test/g"]\n',
    ): [
        RemoteReference(key_path="project.optional-dependencies.extra[0]", value="a @ https://x.test/a"),
        RemoteReference(key_path="dependency-groups.dev[1]", value="b @ https://x.test/b"),
        RemoteReference(key_path="tool.uv.dev-dependencies[0]", value="c @ https://x.test/c"),
        RemoteReference(key_path="tool.uv.override-dependencies[0]", value="d @ https://x.test/d"),
        RemoteReference(key_path="tool.uv.constraint-dependencies[0]", value="e @ https://x.test/e"),
        RemoteReference(key_path="tool.uv.build-constraint-dependencies[0]", value="f @ https://x.test/f"),
        RemoteReference(key_path="build-system.requires[0]", value="g @ https://x.test/g"),
    ],
    (
        "package.json",
        '{"dependencies": {"react": "^19.0.0", "tilde": "~1.2.3", "file": "file:../shared", "link": "link:~/sdk",'
        ' "home": "~/home", "relative": "../relative", "count": 7},'
        ' "devDependencies": {"alias": "npm:react@19", "jsr": "jsr:@std/path@^1", "workspace": "workspace:*",'
        ' "catalog": "catalog:", "tag": "latest"}}',
    ): [
        DeclaredPath(key_path="dependencies.file", value="file:../shared", path=Path("../shared")),
        DeclaredPath(key_path="dependencies.link", value="link:~/sdk", path=Path("/home/user/sdk")),
        DeclaredPath(key_path="dependencies.home", value="~/home", path=Path("/home/user/home")),
        DeclaredPath(key_path="dependencies.relative", value="../relative", path=Path("../relative")),
    ],
    (
        "package.json",
        '{"optionalDependencies": {"git": "git+https://x.test/lint.git", "hosted": "github:owner/lint",'
        ' "scp": "git@github.com:owner/lint.git", "shorthand": "owner/lint#main", "tarball": "https://x.test/lint.tgz"},'
        ' "peerDependencies": {"scoped": "@scope/name", "nested": "vendor/packages/lint", "archive": "lint-1.0.0.TGZ",'
        ' "hidden": ".lint"}}',
    ): [
        RemoteReference(key_path="optionalDependencies.git", value="git+https://x.test/lint.git"),
        RemoteReference(key_path="optionalDependencies.hosted", value="github:owner/lint"),
        RemoteReference(key_path="optionalDependencies.scp", value="git@github.com:owner/lint.git"),
        RemoteReference(key_path="optionalDependencies.shorthand", value="owner/lint#main"),
        RemoteReference(key_path="optionalDependencies.tarball", value="https://x.test/lint.tgz"),
        DeclaredPath(key_path="peerDependencies.scoped", value="@scope/name", path=Path("@scope/name")),
        DeclaredPath(
            key_path="peerDependencies.nested", value="vendor/packages/lint", path=Path("vendor/packages/lint")
        ),
        DeclaredPath(key_path="peerDependencies.archive", value="lint-1.0.0.TGZ", path=Path("lint-1.0.0.TGZ")),
        DeclaredPath(key_path="peerDependencies.hidden", value=".lint", path=Path(".lint")),
    ],
    ("package.json", "[]"): [],
    (
        "pnpm-workspace.yaml",
        "packages:\n  - packages/*\n  - '!../legacy'\n  - 7\n"
        "catalog:\n  shared: link:../shared\n  react: ^19.0.0\n"
        "catalogs:\n  next:\n    lint: github:owner/lint\n  broken: text\n"
        "overrides:\n  sdk: ~/sdk\n  removed: '-'\n",
    ): [
        DeclaredPath(key_path="packages[0]", value="packages/*", path=Path("packages/*")),
        DeclaredPath(key_path="packages[1]", value="!../legacy", path=Path("../legacy")),
        DeclaredPath(key_path="catalog.shared", value="link:../shared", path=Path("../shared")),
        RemoteReference(key_path="catalogs.next.lint", value="github:owner/lint"),
        DeclaredPath(key_path="overrides.sdk", value="~/sdk", path=Path("/home/user/sdk")),
    ],
    ("pnpm-workspace.yaml", ""): [],
    ("pyproject.toml", "[tool.uv.sources\n"): (
        "TOMLDecodeError: Expected ']' at the end of a table declaration (at line 1, column 17)"
    ),
    ("package.json", '{"dependencies": '): "JSONDecodeError: Expecting value: line 1 column 18 (char 17)",
    ("pnpm-workspace.yaml", "a: b: c\n"): (
        'ScannerError: mapping values are not allowed here\n  in "<unicode string>", line 1, column 5:\n'
        "    a: b: c\n        ^"
    ),
    ("requirements.txt", "pkg\n"): "ValueError: not a pyproject.toml, package.json or pnpm-workspace.yaml file",
}
"""Manifest file names and texts, each with its declarations in manifest order or the parse error it raises."""

JUDGEMENTS: dict[Declaration, tuple[bool, str]] = {
    DeclaredPath(key_path="tool.uv.sources.shared.path", value="../shared", path=Path("/repository/packages/shared")): (
        False,
        'tool.uv.sources.shared.path = "../shared" resolves outside the repository',
    ),
    DeclaredPath(key_path="packages[0]", value=".", path=Path("/repository")): (
        False,
        'packages[0] = "." resolves outside the repository',
    ),
    DeclaredPath(key_path="dependencies.sdk", value="../pragma-sdk", path=Path("/pragma-sdk")): (
        True,
        'dependencies.sdk = "../pragma-sdk" resolves outside the repository',
    ),
    DeclaredPath(key_path="dependencies.fork", value="../repository-fork", path=Path("/repository-fork")): (
        True,
        'dependencies.fork = "../repository-fork" resolves outside the repository',
    ),
    RejectedSource(key_path="tool.uv.sources.sdk", source="bare"): (
        True,
        'tool.uv.sources.sdk = "bare" is neither a workspace member nor a path inside the repository',
    ),
    RejectedSource(key_path="tool.uv.sources.sdk", source=datetime.date(1979, 5, 27)): (
        True,
        'tool.uv.sources.sdk = "1979-05-27" is neither a workspace member nor a path inside the repository',
    ),
    RemoteReference(key_path="dependencies.lint", value="github:owner/lint"): (
        True,
        'dependencies.lint = "github:owner/lint" does not resolve from a registry',
    ),
}
"""Resolved declarations, each with whether it breaks the policy under ``/repository`` and its violation line."""


def describe_collection(manifest_name: str, text: str) -> list[Declaration] | str:
    """Describe what collecting the declarations of one manifest text gives.

    Args:
        manifest_name: File name of the manifest.
        text: The manifest's text.

    Returns:
        The declarations in manifest order, or the parse error's type and message.
    """
    try:
        return collect_manifest_declarations(manifest_name, text, MANIFEST_DIRECTORY, HOME_DIRECTORY)
    except (ValueError, yaml.YAMLError) as error:
        return f"{type(error).__name__}: {error}"


def test_manifest_declarations_collected() -> None:
    """Paths, non-workspace uv sources and non-registry references are collected by key; bad text raises."""
    assert {key: describe_collection(*key) for key in COLLECTIONS} == COLLECTIONS


def test_declarations_judged() -> None:
    """A path breaks the policy only outside the repository root; rejected sources and remote references always do."""
    assert {
        declaration: (is_violation(declaration, REPOSITORY_ROOT), declaration.describe_violation())
        for declaration in JUDGEMENTS
    } == JUDGEMENTS
