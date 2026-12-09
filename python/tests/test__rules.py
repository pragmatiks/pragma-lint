"""Tests for bundled semgrep rule discovery."""

from __future__ import annotations

import yaml

from pragmatiks_lint import list_rules
from pragmatiks_lint._rules import bundled_rules_directory


def test_list_rules_matches_yaml_rule_ids() -> None:
    """Verify the public rule list mirrors bundled YAML rule IDs."""
    expected_rule_ids: set[str] = set()

    with bundled_rules_directory() as rules_directory:
        for rule_file in rules_directory.glob("*.yml"):
            payload = yaml.safe_load(rule_file.read_text())
            expected_rule_ids.update(rule["id"] for rule in payload["rules"])

    assert set(list_rules()) == expected_rule_ids
