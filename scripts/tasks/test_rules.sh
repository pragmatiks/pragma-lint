#!/usr/bin/env bash
set -euo pipefail

ceiling_seconds=60
repository_root="$(git rev-parse --show-toplevel)"
cd "$repository_root/python"

uv run --frozen --all-extras semgrep --version --disable-version-check >/dev/null

SECONDS=0
uv run --frozen --all-extras semgrep --test --strict --metrics=off "$repository_root/rules"
if ((SECONDS > ceiling_seconds)); then
  echo "rules:test took ${SECONDS}s, over its ${ceiling_seconds}s ceiling." >&2
  exit 1
fi
