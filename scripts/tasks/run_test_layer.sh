#!/usr/bin/env bash
set -euo pipefail

layer=$1
ceiling_seconds=$2

if [ ! -d "tests/$layer" ]; then
  echo "No $layer tests under tests/$layer." >&2
  exit 1
fi

COVERAGE_FILE=".coverage.$layer" uv run --frozen \
  python -m pytest -p no:anyio --cov --cov-context=test --cov-report= \
  --run-ceiling-seconds="$ceiling_seconds" "tests/$layer"

uv run --frozen python scripts/check_test_redundancy.py ".coverage.$layer"
