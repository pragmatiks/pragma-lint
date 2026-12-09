# Testing

What each test run covers, how the semgrep rules are tested, and what CI runs.

## Runs

| Command | Covers |
|---------|--------|
| `mise run test` (alias of `mise run all:test`) | `rules:test`, `python:test` and `js:test` |
| `mise run rules:test` | `semgrep --test --strict` over the annotated targets in `rules/` |
| `mise run python:test` | pytest over `python/tests/`: the `comments`, `sources` and `uv_pip` hook modules, rule discovery and the `pragma lint` commands |
| `mise run js:test` | Vitest over `js/tests/`: the ESLint configs and rules |
| `mise run check:rule-targets` | Every rule has the annotated targets `semgrep --test` needs; part of `mise run check` |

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

## CI

`.github/workflows/ci.yaml` runs two jobs on every pull request and every push to `main`:

| Job | Runs |
|-----|------|
| `Unit and integration tests` | `mise run test` |
| `Check, pre-commit and lint` | `mise run check:ci`: `all:check` (Python and JS checks and `check:rule-targets`), every pre-commit hook on all files, and `python:check-base` |
