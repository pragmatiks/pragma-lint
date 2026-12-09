"""Unit tests of reading rule ids out of a semgrep rule file's YAML text."""

from __future__ import annotations

from pragmatiks_lint._rules import parse_rule_ids


RULE_IDS: dict[str, list[str]] = {
    "rules:\n  - id: pra-first\n    severity: ERROR\n  - id: pra-second\n": ["pra-first", "pra-second"],
    "rules:\n  - id: pra-first\n  - severity: ERROR\n  - id: 7\n  - pra-bare\n": ["pra-first"],
    "rules: pra-first\n": [],
    "other: value\n": [],
    "": [],
    "- id: pra-first\n": [],
    "pra-first\n": [],
}
"""Rule file texts, each with the string ids of the rule mappings in its ``rules`` list, in file order."""


def test_rule_ids_parsed() -> None:
    """Only string ids of mappings in a top-level rules list count; any other document shape holds no rule."""
    assert {text: parse_rule_ids(text) for text in RULE_IDS} == RULE_IDS
