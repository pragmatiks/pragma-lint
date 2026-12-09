# Testing

What each test run covers, how the semgrep rules are tested, and what CI runs.

## Runs

| Command | Covers |
|---------|--------|
| `mise run test` (alias of `mise run all:test`) | `rules:test`, `python:test:unit`, `python:test:integration` and `js:test` |
| `mise run rules:test` | `semgrep --test --strict` over the annotated targets in `rules/` |
| `mise run python:test:unit` | pytest over `python/tests/unit/`: the pure functions of `pragmatiks_lint`, under a 30 s ceiling |
| `mise run python:test:integration` | pytest over `python/tests/integration/`: the hook modules, semgrep runs and the `pragma lint` commands on files under `tmp_path`, in-process, under a 120 s ceiling |
| `mise run js:test` | Vitest over `js/tests/`: the ESLint configs and rules |
| `mise run check:rule-targets` | Every rule has the annotated targets `semgrep --test` needs; part of `mise run check` |
| `mise run check:test-files` | The Python test layout below; part of `mise run check` |
| `mise run python:lint` | The bundled Pragmatiks rules over `python/src` and `python/tests`; part of `mise run check` |

## Rule tests

Each rule file `rules/<rule>.yml` has an annotated target beside it for every language its rules serve: `rules/<rule>.py` for `python`, `rules/<rule>.js` for `javascript` and `rules/<rule>.ts` for `typescript`. `pra_srp_and_or_name.yml` holds a Python rule and a JavaScript and TypeScript rule, so it has all three. `semgrep --test` pairs a rule file with the targets that share its stem and scores the annotations in them:

- `ruleid: <id>` on a comment line of its own: a finding of `<id>` must start on the next line. A finding starts on its first line, so a decorated function starts at its decorator and a multi-line call at its opening line.
- `ok: <id>`: the next line is one the rule must stay silent on. `semgrep --test` fails on every finding without a `ruleid:` above it, so `ok:` names the cases a rule must not match rather than adding a check of its own.
- `todoruleid: <id>` and `todook: <id>` take their line out of scoring both ways: they never fail, and they never notice when the rule is fixed. They mark only a line whose behaviour is a filed rule bug, and that issue removes them.

`--strict` fails the run when semgrep errors out running a rule file, an error the exit status otherwise ignores. A syntax error in a target does not fail the run by itself, with or without `--strict`. Targets violate rules on purpose, so no other checker reads them: ruff and mypy run inside `python/`, ESLint and prettier inside `js/`, the `check-comments` hook excludes `rules/*.py`, and the `check-uv-pip` hook reads only files that run commands. The vendor tasks copy only `rules/*.yml` into the packages, so targets never ship.

`semgrep --test` ignores a rule's `paths:` filters, so the targets do not test which files a rule includes or excludes.

A rule change edits its targets in the same commit: a new match needs a `ruleid:` line and a new exception an `ok:` line.

### Rule target check

`semgrep --test` passes a rule with no target, and a target with no annotated line where the rule reports nothing. `check:rule-targets` (`python/scripts/check_rule_targets.py`) closes both gaps. It fails when:

- a rule's language has no target, for example `pra_srp_and_or_name.yml: pra-srp-and-or-name-js needs pra_srp_and_or_name.js`;
- a target lacks a `ruleid:` or an `ok:` line for a rule id it serves; `todoruleid:` and `todook:` lines do not count;
- a rule names a language other than `python`, `javascript` and `typescript` (or `py`, `js` and `ts`);
- a file in `rules/` is not a target some rule needs.

### Ceiling

`rules:test` (`scripts/tasks/test_rules.sh`) fails when the `semgrep --test` run takes longer than 60 s. It syncs the Python environment first, through `uv run ... semgrep --version`, and starts the timer after, so installing semgrep on a fresh runner does not count.

## Python tests

`python/` carries a unit and an integration test layer under the guardrails of pragma-sdk and the hub: no test doubles, one test file per source module, a redundancy check and a run ceiling per layer. Neither layer needs Docker or any service.

### Layers

- `tests/unit` covers pure functions: rule id parsing, finding severity, semgrep command and output parsing, comment and `uv pip` detection, the dependency declarations of a manifest and their verdicts. Its tests are `small`: filesystem, subprocesses and sleeping fail them, and so does a test over 1 s.
- `tests/integration` covers the package's I/O on files under `tmp_path`, in-process: the `comments`, `sources` and `uv_pip` hooks, semgrep runs over a tree with a `.semgrepignore` and the bundled rules' `paths:` filters, and the `pragma lint` commands through Typer's `CliRunner`. Its tests are `medium`.
- The root `python/conftest.py` marks every test under `tests/unit` `small` and every one under `tests/integration` `medium` at collection, and pytest-test-categories enforces the limits in strict mode. A test anywhere else stops the run.
- The integration layer runs the real semgrep the `check` extra installs; a missing semgrep is reached by running `pragma lint check` with `PATH` pointing nowhere.

### Layout

- One test file per source module: `tests/<layer>/test_<name>.py` tests `src/pragmatiks_lint/<name>.py`. A layer holds only `conftest.py` and such test files, with no `__init__.py`. `mise run check:test-files` (`python/scripts/check_test_files.py`) fails otherwise.
- Tests are module-level functions with a one-line docstring, no comments, and no `_and_` or `_or_` in their name. Imports sit at module level (ruff `PLC0415`).
- A test checks a table: one dictionary maps each input to its expected result, and the test asserts that the results of every input equal the table, so one test covers many cases and the redundancy check stays meaningful.

### No test doubles

- ruff `TID251` bans importing `unittest.mock`, `mock`, `pytest_mock`, `pytest.MonkeyPatch`, `freezegun`, `time_machine`, `respx`, `responses`, `pytest_httpx`, `aioresponses` and `asynctest`.
- The bundled rule `pra-no-test-double-fixture` bans requesting the `monkeypatch` or `mocker` fixtures, through `mise run python:lint`.

### Redundancy

A test that covers nothing new fails its layer. Each layer runs under branch coverage of `pragmatiks_lint` with one coverage context per test, into its own `python/.coverage.<layer>` file; once pytest passes, `python/scripts/check_test_redundancy.py` (a byte-identical copy of pragma-sdk's and the hub's) compares the tests by the arcs their run phase covers. A test is flagged when every arc it covers is still covered by another kept test. Unit and integration tests are judged apart. Work done only in a subprocess, such as semgrep's own scan, records no arc.

### Ceilings

`scripts/tasks/run_test_layer.sh` runs a layer; the unit run fails past 30 s of wall clock and the integration run past 120 s (`--run-ceiling-seconds`, required, enforced by `python/conftest.py`).

## CI

`.github/workflows/ci.yaml` runs two jobs on every pull request and every push to `main`:

| Job | Runs |
|-----|------|
| `Unit and integration tests` | `mise run test` |
| `Check, pre-commit and lint` | `mise run check:ci`: `all:check` (Python and JS checks and `check:rule-targets`), every pre-commit hook on all files, and `python:check-base` |
