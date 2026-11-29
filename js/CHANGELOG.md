# Changelog

## js-v0.14.0 (2026-11-29)

### Features

- **rules**: make pra-no-underscore-members an error and exempt PrivateAttr, module accessors and foreign attributes (PRA-1061)

## js-v0.13.0 (2026-11-29)

### Features

- **rules**: add pra-no-underscore-members for principle 13

## js-v0.12.0 (2026-11-20)

### Bug Fixes

- **js**: compose the unit-test bans with the consumer's base config and ban require() and import() of I/O modules (PRA-1002)
- **js**: keep the Next bans in the unit-test config and close its I/O gaps (PRA-1002)

### Features

- **js**: export the unit-test bans as pragmatiksUnitTestConfig (PRA-1002)

## js-v0.11.0 (2026-11-20)

### Features

- **rules**: ban monkeypatch and mocker fixtures in tests (PRA-997)

## js-v0.10.1 (2026-11-08)

### Bug Fixes

- **rules**: flag pure-prefix results bound only to _ in pra-pure-call-result-dropped (PRA-733)

## js-v0.10.0 (2026-11-08)

### Features

- **rules**: add Python shape rules from the PRA-703 reviews (PRA-733)

## js-v0.9.0 (2026-11-08)

### Features

- **rules**: drop the TS/JS comment semgrep rules the ESLint rules replace (PRA-680)
- **js**: add the no-comments and css-no-comments ESLint rules (PRA-680)

## js-v0.8.0 (2026-11-07)

### Features

- **rules**: flag pure-prefixed functions that perform I/O (PRA-453, PRA-750)

## js-v0.7.0 (2026-10-07)

### Bug Fixes

- **rules**: recognize Path.open and with-open as file I/O in pra-io-prefix-mismatch

### Features

- **rules**: drop the Python comment rules the strict comment check replaces

## js-v0.6.0 (2026-09-27)

### Features

- **js**: require ESLint 10 and Tailwind 4.3

## js-v0.5.0 (2026-09-27)

### Features

- **js**: add /next frontend design rules backed by Tailwind's design system

## js-v0.4.1 (2026-07-30)

### Bug Fixes

- **js**: declare the pnpm workspace packages field

## js-v0.4.0 (2026-07-30)

### Features

- **rules**: flag db_* and *_db compounds in the abbreviation rule

## js-v0.3.4 (2026-05-25)

### Bug Fixes

- **js**: upgrade npm in CI to enable OIDC trusted publishers

## js-v0.3.3 (2026-05-25)

### Bug Fixes

- **js**: remove registry-url from setup-node so npm uses OIDC

## js-v0.3.2 (2026-05-25)

### Bug Fixes

- **js**: add OIDC subject debug step to publish workflow

## js-v0.3.1 (2026-05-25)

### Bug Fixes

- **js**: use npm publish for OIDC compatibility

## js-v0.3.0 (2026-05-25)

### Features

- **rules**: recognize pathlib + subprocess + shutil I/O in pra-io-prefix-mismatch (#4)

## js-v0.2.0 (2026-05-10)

### Misc

- chore(js): align npm baseline to 0.2.0 to match PyPI v0.2.0

## 0.1.0 - 2026-05-10

- Scaffolded the unified `pragma-lint` mono-repo.
- Added shared semgrep rules in `rules/`.
- Added library-only Python package `pragmatiks-lint`.
- Added library-only npm package `@pragmatiks/lint`.
- Added build-time rule vendoring for both package artifacts.
