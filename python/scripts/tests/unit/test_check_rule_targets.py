"""Unit tests of how the rule target check parses rule documents, finds missing annotations and rejects its usage."""

from __future__ import annotations

from pathlib import Path

import pytest

from check_rule_targets import RuleFileError, find_missing_annotations, main, parse_rule_languages


RULE_DOCUMENTS: dict[str, list[tuple[str, str]] | str] = {
    "rules:\n  - id: pra-a\n    languages: [python, ts]\n  - id: pra-b\n    languages: [js]\n": [
        ("pra-a", "python"),
        ("pra-a", "ts"),
        ("pra-b", "js"),
    ],
    "rules: [\n": (
        "while parsing a flow node expected the node content, but found '<stream end>' in \"<unicode string>\","
        " line 2, column 1: ^"
    ),
    "- id: pra-a\n": "no rules list",
    "rules:\n  id: pra-a\n": "no rules list",
    "rules:\n  - pra-a\n": "a rule lacks a string id or a languages list",
    "rules:\n  - id: 7\n    languages: [python]\n": "a rule lacks a string id or a languages list",
    "rules:\n  - id: pra-a\n    languages: python\n": "a rule lacks a string id or a languages list",
    "rules:\n  - id: pra-a\n    languages: [python, 3]\n": "pra-a has a language that is not a string",
}
"""Rule file texts, each with its ``(rule id, language)`` pairs or the message of the error that rejects it."""

TARGETS: dict[tuple[str, str, tuple[str, ...]], list[str]] = {
    ("clean.py", "# ruleid: pra-a\nbad()\n# ok: pra-a\ngood()\n", ("pra-a",)): [],
    ("listed.js", "  // ruleid: pra-a, pra-b\nbad();\n\t//ok:pra-a,pra-b\ngood();\n", ("pra-a", "pra-b")): [],
    (
        "unscored.ts",
        "// todoruleid: pra-a\n// todook: pra-a\nbad(); // ruleid: pra-a\n# ok: pra-a\n// ruleid: , pra-b\n",
        ("pra-a", "pra-b"),
    ): [
        "unscored.ts: pra-a has no ruleid: annotation",
        "unscored.ts: pra-a has no ok: annotation",
        "unscored.ts: pra-b has no ok: annotation",
    ],
}
"""A target's name, its text and the rule ids it serves, each with the line of every annotation the text lacks."""


def describe_parse(text: str) -> list[tuple[str, str]] | str:
    """Describe what parsing a rule file's text gives.

    Args:
        text: The rule file's text.

    Returns:
        The ``(rule id, language)`` pairs, or the message of the ``RuleFileError`` that rejects the text.
    """
    try:
        return parse_rule_languages(text)
    except RuleFileError as error:
        return str(error)


def test_rule_documents_parsed() -> None:
    """Every rule's id pairs with each language; text that is no YAML rules list of string ids and languages fails."""
    assert {text: describe_parse(text) for text in RULE_DOCUMENTS} == RULE_DOCUMENTS


def test_missing_annotations_found() -> None:
    """Only ``ruleid:`` and ``ok:`` comment lines of their own, in the target's comment syntax, score a rule id."""
    assert {
        (name, text, rule_ids): find_missing_annotations(Path(name), text, list(rule_ids))
        for name, text, rule_ids in TARGETS
    } == TARGETS


def test_usage_rejected(capsys: pytest.CaptureFixture[str]) -> None:
    """A run without exactly one rules directory argument prints the usage and exits 2."""
    assert [main(arguments) for arguments in ([], ["rules", "more"])] == [2, 2]
    assert capsys.readouterr().err == "usage: python scripts/check_rule_targets.py <rules directory>\n" * 2
