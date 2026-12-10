# Development

Toolchain, tasks, tests and how a principle change flows into the rules.

## Toolchain

mise is the only toolchain source: `mise.toml` pins python, node, pnpm, uv, pre-commit, commitizen and yq; `aqua:npm/cli` stays first so its npm precedes node's on PATH. `mise.lock` and `.mise/locks/` lock them for macOS arm64 and Linux x64. On a fresh clone run `mise trust`, then `mise run install`.

Use mise tasks (`mise tasks` lists them all):

| Command | Purpose |
|---------|---------|
| `mise run install` | Install the locked toolchain, Python and JS dependencies and the pre-commit hook |
| `mise run lock:toolchain` | Re-lock the toolchain after editing `mise.toml` (needs mise at the `min_version` in `mise.toml`) |
| `mise run check:mise-pins` | Fail when a `jdx/mise-action` step's `version:` or `sha256:` differs from `min_version` and its runner's mise binary checksum |
| `mise run check:toolchain-scripts` | Fail when a shared toolchain script under `scripts/tasks/` or the git hook `scripts/git_hooks/hook.sh` differs from the public repositories' copies (same-named branch, else `main`) |
| `mise run python:install` | Install Python dependencies |
| `mise run python:check` | Ruff, one mypy run over the package, its tests and `scripts`, the test layout (`check:test-files`) and the bundled rules over `src`, `tests` and `scripts` (`python:lint`) |
| `mise run python:test:unit` | The Python unit tests of the package and the scripts: pure functions, under a 30 s ceiling and the redundancy check |
| `mise run python:test:integration` | The Python integration tests of the package and the scripts: the hooks, semgrep runs, the `pragma lint` commands and the scripts on `tmp_path` files, under a 120 s ceiling and the redundancy check |
| `mise run python:build` | Build wheel and sdist |
| `mise run python:check-base` | Prove the wheel's base install has no semgrep, typer or rich and runs every hook module |
| `mise run js:install` | Install JS dependencies |
| `mise run js:check` | ESLint, TypeScript and `check:js-test-files` |
| `mise run js:test:unit` | Vitest unit tests: in memory, 1 s per test, 30 s per run |
| `mise run js:test:integration` | Vitest integration tests: files on disk, 120 s per run (Node >=22.15) |
| `mise run check:js-test-files` | Fail when a file under `js/tests` does not mirror a `js/src` module |
| `mise run js:build` | Build npm dist |
| `mise run js:pack` | Pack the committed HEAD as an npm tarball with the CI publish toolchain (commit first) |
| `mise run all:install` | Install Python and JS dependencies and the pre-commit hook |
| `mise run check:rule-targets` | Fail when a rule lacks an annotated target per language with a `ruleid:` and an `ok:` line per rule id, or a file in `rules/` is no rule's target |
| `mise run rules:test` | `semgrep --test` over the annotated targets beside each rule, under a 60 s ceiling |
| `mise run all:check` (alias `mise run check`) | Run all checks, `check:rule-targets` included |
| `mise run all:test` (alias `mise run test`) | Run `rules:test`, `python:test:unit`, `python:test:integration`, `js:test:unit` and `js:test:integration` |

## Testing

`mise run test` runs every test. What each run covers, how the semgrep rules are tested through annotated targets, and what CI runs: `docs/testing.md`.

## Maintenance

The engineering principles live in the pragma-kit plugin's `skills/engineering-principles/SKILL.md`. To change a principle:

1. Edit that skill in pragma-kit.
2. Update the matching `pragmatiks-lint` / `@pragmatiks/lint` rules here and publish.
3. Bump consumers (lockfile bumps cascade like SDK changes).
