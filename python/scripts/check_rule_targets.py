"""Rule target check: every semgrep rule has an annotated target per language that ``semgrep --test`` scores.

Run as ``python scripts/check_rule_targets.py <rules directory>``. Each ``<stem>.yml`` in the directory names its
rules and their ``languages``: ``python`` and ``py`` need ``<stem>.py``, ``javascript`` and ``js`` need
``<stem>.js``, ``typescript`` and ``ts`` need ``<stem>.ts``, and any other language is a failure. Each needed target
must exist and carry, for every rule id it serves, at least one ``ruleid:`` and one ``ok:`` annotation on a comment
line of its own (``#`` in ``.py``, ``//`` in ``.js`` and ``.ts``), with several ids separated by commas;
``semgrep --test`` passes a rule with no target, and a target with no annotated line where the rule reports nothing.
``todoruleid:`` and ``todook:`` lines are unscored by ``semgrep --test`` and never count here. Every other file in
the directory, hidden files aside, must be a target some rule needs. Each problem prints as one ``name: reason``
line, followed by the policy footer and exit status 1; a clean run prints nothing and exits 0.
"""

from __future__ import annotations

import re
import sys
from collections import defaultdict
from pathlib import Path

import yaml

from pragmatiks_lint.report import print_report


LANGUAGE_SUFFIXES = {
    "python": ".py",
    "py": ".py",
    "javascript": ".js",
    "js": ".js",
    "typescript": ".ts",
    "ts": ".ts",
}
COMMENT_MARKERS = {".py": "#", ".js": "//", ".ts": "//"}
SCORED_KINDS = ("ruleid", "ok")
POLICY_FOOTER = (
    "\n"
    "rule target check failed\n"
    "\n"
    "Policy: each rule has an annotated target beside it for every language it serves, with at least one\n"
    "ruleid: and one ok: line per rule id; see docs/testing.md.\n"
)


class RuleFileError(Exception):
    """A rule YAML file that cannot be read as rules with a string id and a list of string languages."""


def main(arguments: list[str]) -> int:
    """Check the rules directory named by the single argument.

    Args:
        arguments: The command-line arguments: the rules directory alone.

    Returns:
        0 when every rule has its scored targets, 1 when any problem is reported, 2 on a usage error.
    """
    if len(arguments) != 1:
        print("usage: python scripts/check_rule_targets.py <rules directory>", file=sys.stderr)
        return 2

    return print_report(collect_report_lines(Path(arguments[0])), POLICY_FOOTER)


def collect_report_lines(rules_directory: Path) -> list[str]:
    """Collect one report line per problem across a rules directory.

    Args:
        rules_directory: Directory holding the rule YAML files and their targets.

    Returns:
        The report lines: rule files first, then targets, then files no rule needs; empty when every rule has its
        scored targets.
    """
    report_lines: list[str] = []
    needed_rule_ids: defaultdict[str, set[str]] = defaultdict(set)
    for rule_path in sorted(rules_directory.glob("*.yml")):
        try:
            rule_languages = load_rule_languages(rule_path)
        except RuleFileError as error:
            report_lines.append(f"{rule_path.name}: cannot parse: {error}")
            continue

        for rule_id, language in rule_languages:
            suffix = LANGUAGE_SUFFIXES.get(language)
            if suffix is None:
                report_lines.append(f"{rule_path.name}: {rule_id} language {language} has no target suffix")
            else:
                needed_rule_ids[rule_path.stem + suffix].add(rule_id)

    for target_name, rule_ids in sorted(needed_rule_ids.items()):
        report_lines.extend(check_target(rules_directory / target_name, sorted(rule_ids)))

    unneeded_targets = [
        path
        for path in sorted(rules_directory.iterdir())
        if path.is_file()
        and not path.name.startswith(".")
        and path.suffix != ".yml"
        and path.name not in needed_rule_ids
    ]
    report_lines.extend(f"{path.name}: no rule in {path.stem}.yml needs this target" for path in unneeded_targets)
    return report_lines


def load_rule_languages(rule_path: Path) -> list[tuple[str, str]]:
    """Load every rule id of a rule YAML file paired with each of its languages.

    Args:
        rule_path: Path of the rule YAML file.

    Returns:
        One ``(rule id, language)`` pair per language of each rule, in file order.

    Raises:
        RuleFileError: When the file cannot be read as UTF-8 text, or its text is no rules document.
    """
    try:
        text = rule_path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as error:
        raise RuleFileError(format_error(error)) from error

    return parse_rule_languages(text)


def parse_rule_languages(text: str) -> list[tuple[str, str]]:
    """Parse every rule id of a rule YAML document paired with each of its languages.

    Args:
        text: The rule YAML file's content.

    Returns:
        One ``(rule id, language)`` pair per language of each rule, in document order.

    Raises:
        RuleFileError: When the text is not YAML, has no ``rules`` list, or holds a rule without a string ``id``
            and a list of string ``languages``.
    """
    try:
        document = yaml.safe_load(text)
    except yaml.YAMLError as error:
        raise RuleFileError(format_error(error)) from error

    rules = document.get("rules") if isinstance(document, dict) else None
    if not isinstance(rules, list):
        raise RuleFileError("no rules list")

    pairs: list[tuple[str, str]] = []
    for rule in rules:
        rule_id = rule.get("id") if isinstance(rule, dict) else None
        languages = rule.get("languages") if isinstance(rule, dict) else None
        if not isinstance(rule_id, str) or not isinstance(languages, list):
            raise RuleFileError("a rule lacks a string id or a languages list")

        if not all(isinstance(language, str) for language in languages):
            raise RuleFileError(f"{rule_id} has a language that is not a string")

        pairs.extend((rule_id, language) for language in languages)
    return pairs


def format_error(error: Exception) -> str:
    """Format an error's message on one line, its whitespace runs collapsed to single spaces.

    Args:
        error: The error raised while reading or parsing a rule file.

    Returns:
        The one-line message.
    """
    return " ".join(str(error).split())


def check_target(target_path: Path, rule_ids: list[str]) -> list[str]:
    """Check that a target exists and scores every rule id it serves both ways.

    Args:
        target_path: Path of the target file, whose suffix is one of ``COMMENT_MARKERS``.
        rule_ids: The rule ids whose languages need this target, sorted.

    Returns:
        A single line naming the missing target and its rule file, or one line per rule id and annotation kind
        the target lacks; empty when the target scores every rule id both ways.
    """
    if not target_path.is_file():
        return [f"{target_path.stem}.yml: {', '.join(rule_ids)} needs {target_path.name}"]

    return find_missing_annotations(target_path, target_path.read_text(encoding="utf-8"), rule_ids)


def find_missing_annotations(target_path: Path, text: str, rule_ids: list[str]) -> list[str]:
    """Find the scored annotations a target's text lacks.

    Args:
        target_path: Path of the target file, whose suffix is one of ``COMMENT_MARKERS``; never read.
        text: The target file's content.
        rule_ids: The rule ids whose languages need this target, sorted.

    Returns:
        One line per rule id and annotation kind the text lacks; empty when it scores every rule id both ways.
    """
    annotations = extract_annotations(text, COMMENT_MARKERS[target_path.suffix])
    return [
        f"{target_path.name}: {rule_id} has no {kind}: annotation"
        for rule_id in rule_ids
        for kind in SCORED_KINDS
        if (kind, rule_id) not in annotations
    ]


def extract_annotations(text: str, comment_marker: str) -> set[tuple[str, str]]:
    """Extract the scored annotations written on comment lines of their own.

    Args:
        text: The target file's content.
        comment_marker: The comment marker of the target's language, ``#`` or ``//``.

    Returns:
        One ``(kind, rule id)`` pair per rule id named by a ``ruleid:`` or ``ok:`` comment line.
    """
    pattern = re.compile(rf"^[ \t]*{re.escape(comment_marker)}[ \t]*(ruleid|ok):(.+)$", re.MULTILINE)
    return {
        (match.group(1), rule_id.strip())
        for match in pattern.finditer(text)
        for rule_id in match.group(2).split(",")
        if rule_id.strip()
    }


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
