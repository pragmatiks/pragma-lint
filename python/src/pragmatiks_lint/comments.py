"""Strict no-comments check for Python files (engineering principle 10).

Run as ``python -m pragmatiks_lint.comments <file> ...``; pre-commit passes the staged Python files.
Every comment is disallowed, trailing comments included, except a shebang on line 1 and an exact bare
tool directive: ``# noqa``, ``# ruff: noqa``, ``# type: ignore``, ``# ty: ignore`` (each with optional
codes) and ``# fmt: off|on|skip``. A directive followed by prose is disallowed; the justification belongs
in the owning docstring. Each disallowed comment prints as ``path:line: comment``. A file that cannot be
read (missing, unreadable) prints as ``path: cannot read: reason``, and one that cannot be tokenized
(unterminated string or bracket, inconsistent dedent, invalid encoding) as ``path: cannot tokenize: reason``;
either counts as a failure, and the remaining files are still scanned. Any printed line is followed by the
policy footer and exit status 1; a clean run prints nothing and exits 0.
Running the module imports the ``pragmatiks_lint`` package and its runtime dependencies, so the hook must
run in an environment where ``pragmatiks-lint`` is installed.
"""

from __future__ import annotations

import io
import re
import sys
import tokenize
from pathlib import Path

from pragmatiks_lint.report import print_report


RULE_CODES = r"[A-Z]+[0-9]+(?:, [A-Z]+[0-9]+)*"
CHECKER_CODES = r"[a-z0-9-]+(?:, ?[a-z0-9-]+)*"
DIRECTIVE = re.compile(
    rf"# noqa(?:: {RULE_CODES})?"
    rf"|# ruff: noqa(?:: {RULE_CODES})?"
    rf"|# (?:type|ty): ignore(?:\[{CHECKER_CODES}\])?"
    r"|# fmt: (?:off|on|skip)"
)
POLICY_FOOTER = (
    "\n"
    "No-comments check failed\n"
    "\n"
    "Policy: no comments (Principle #10). Move rationale worth keeping into the owning docstring.\n"
    "Allowed: a shebang on line 1 and bare tool directives (# noqa, # ruff: noqa, # type: ignore,\n"
    "# ty: ignore, each with optional codes, and # fmt: off|on|skip), with no prose appended.\n"
)


def main(file_paths: list[str]) -> int:
    """Report every disallowed comment and every unreadable or untokenizable file among the given Python files.

    Prints one line per disallowed comment and per unreadable or untokenizable file, followed by the policy
    footer when anything was reported; prints nothing when every file is clean.

    Args:
        file_paths: Paths of the Python files to scan.

    Returns:
        0 when every file is clean, 1 otherwise.
    """
    report_lines = [line for file_path in file_paths for line in collect_report_lines(file_path)]
    return print_report(report_lines, POLICY_FOOTER)


def collect_report_lines(file_path: str) -> list[str]:
    """Collect the report lines for one Python file.

    Args:
        file_path: Path of the Python file to scan.

    Returns:
        One ``path:line: comment`` line per disallowed comment, or a single ``path: cannot read: reason`` or
        ``path: cannot tokenize: reason`` line when the file cannot be read or tokenized; empty when the file is
        clean.
    """
    try:
        disallowed_comments = collect_disallowed_comments(Path(file_path))
    except OSError as error:
        return [f"{file_path}: cannot read: {error.strerror or error}"]
    except (tokenize.TokenError, SyntaxError) as error:
        return [f"{file_path}: cannot tokenize: {error.args[0]}"]

    return [f"{file_path}:{comment.start[0]}: {comment.string}" for comment in disallowed_comments]


def collect_disallowed_comments(file_path: Path) -> list[tokenize.TokenInfo]:
    """Collect every comment in one Python file that the no-comments rule rejects.

    Args:
        file_path: Python file to scan.

    Returns:
        The disallowed comment tokens in source order; empty when the file is clean.

    Raises:
        OSError: The file cannot be opened or read.
        tokenize.TokenError: The source ends inside an unterminated string or bracket, or contains null bytes.
        SyntaxError: The source has an inconsistent dedent (`IndentationError`) or an invalid or unknown
            encoding declaration.
    """  # noqa: DOC502
    return extract_disallowed_comments(file_path.read_bytes(), str(file_path))


def extract_disallowed_comments(source: bytes, source_name: str) -> list[tokenize.TokenInfo]:
    """Extract every comment in Python source bytes that the no-comments rule rejects.

    Args:
        source: The raw bytes of a Python source file.
        source_name: The name that tokenizer errors about the source are reported under, for example the file path.

    Returns:
        The disallowed comment tokens in source order; empty when the source is clean.

    Raises:
        tokenize.TokenError: The source cannot be tokenized, as ``extract_comments`` details.
        SyntaxError: The source cannot be tokenized, as ``extract_comments`` details.
    """  # noqa: DOC502
    return [comment for comment in extract_comments(source, source_name) if not is_allowed_comment(comment)]


def extract_comments(source: bytes, source_name: str) -> list[tokenize.TokenInfo]:
    """Extract every comment token from Python source bytes.

    Note:
        Errors about an invalid or unknown encoding declaration name the source by ``source_name``, which
        ``tokenize`` reads from the stream's ``name``; passing ``str()`` of a file's path reproduces the messages
        of tokenizing that file opened from disk.

    Args:
        source: The raw bytes of a Python source file, encoding cookie and byte order mark included.
        source_name: The name that tokenizer errors about the source are reported under, for example the file path.

    Returns:
        The comment tokens in source order.

    Raises:
        tokenize.TokenError: The source ends inside an unterminated string or bracket, or contains null bytes.
        SyntaxError: The source has an inconsistent dedent (`IndentationError`) or an invalid or unknown
            encoding declaration.
    """  # noqa: DOC502
    stream = io.BytesIO(source)
    stream.name = source_name

    return [token for token in tokenize.tokenize(stream.readline) if token.type == tokenize.COMMENT]


def is_allowed_comment(comment: tokenize.TokenInfo) -> bool:
    """Tell whether a comment may stay under the no-comments rule.

    Args:
        comment: Comment token produced by `tokenize`.

    Returns:
        True for a shebang on the first line or an exact bare tool directive, False otherwise.
    """
    if comment.start == (1, 0) and comment.string.startswith("#!"):
        return True

    return DIRECTIVE.fullmatch(comment.string.rstrip()) is not None


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
