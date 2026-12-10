#!/usr/bin/env bash
set -euo pipefail

layer=$1
ceiling_seconds=$2

paths=()
for directory in "tests/$layer" "scripts/tests/$layer"; do
  if [ -d "$directory" ]; then
    paths+=("$directory")
  fi
done

if [ ${#paths[@]} -eq 0 ]; then
  echo "No $layer tests under tests/$layer or scripts/tests/$layer." >&2
  exit 1
fi

COVERAGE_FILE=".coverage.$layer" uv run --frozen \
  python -m pytest -p no:anyio --cov --cov-context=test --cov-report= \
  --run-ceiling-seconds="$ceiling_seconds" "${paths[@]}"

uv run --frozen python scripts/check_test_redundancy.py ".coverage.$layer"
