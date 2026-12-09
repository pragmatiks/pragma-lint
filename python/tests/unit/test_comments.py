"""Unit tests of the no-comments rule over Python source bytes."""

from __future__ import annotations

import tokenize

from pragmatiks_lint.comments import extract_disallowed_comments


SOURCE_NAME = "src/module.py"
"""Name the sources are tokenized under, which encoding errors repeat."""

EXTRACTIONS: dict[bytes, list[str] | str] = {
    b"#!/usr/bin/env python3\nvalue = 1\n": [],
    b"import os  # noqa\n": [],
    b"import os  # noqa: F401\n": [],
    b"import os  # noqa: F401, E402\n": [],
    b"# ruff: noqa\nvalue = 1\n": [],
    b"# ruff: noqa: E501\nvalue = 1\n": [],
    b"value: int = 'text'  # type: ignore\n": [],
    b"value: int = 'text'  # type: ignore[assignment]\n": [],
    b"value: int = 'text'  # ty: ignore\n": [],
    b"value: int = 'text'  # ty: ignore[invalid-assignment, unresolved-reference]\n": [],
    b"# fmt: off\nvalue = [1,2]\n# fmt: on\n": [],
    b"value = [1,2]  # fmt: skip\n": [],
    b"value = '# not a comment'\n": [],
    b"value = 1\n#!/usr/bin/env python3\n": ["#!/usr/bin/env python3"],
    b"import os  # noqa: F401 kept for side effects\n": ["# noqa: F401 kept for side effects"],
    b"value: int = 'text'  # type: ignore[assignment] until the stubs ship\n": [
        "# type: ignore[assignment] until the stubs ship"
    ],
    b"# WHY: the upstream API is eventually consistent\nvalue = 1\n": [
        "# WHY: the upstream API is eventually consistent"
    ],
    b"value = 1  # pragma: no cover\n": ["# pragma: no cover"],
    b"# first\nvalue = 1  # second\n": ["# first", "# second"],
    b'value = """unterminated\n': "TokenError: EOF in multi-line string",
    b"def broken(:\n    pass\n": "TokenError: unexpected EOF in multi-line statement",
    b"value = 1\x00\n": "TokenError: source code cannot contain null bytes",
    b"if True:\n        first = 1\n    second = 2\n": (
        "IndentationError: unindent does not match any outer indentation level"
    ),
    b"# -*- coding: nonexistent -*-\nvalue = 1\n": "SyntaxError: unknown encoding for 'src/module.py': nonexistent",
    b"value = '\xff'\n": "SyntaxError: invalid or missing encoding declaration for 'src/module.py'",
}
"""Python source bytes, each with its disallowed comments in source order or the tokenizer error it raises."""


def describe_extraction(source: bytes) -> list[str] | str:
    """Describe what extracting the disallowed comments of one source gives.

    Args:
        source: Python source bytes.

    Returns:
        The text of each disallowed comment in source order, or the tokenizer error's type and message.
    """
    try:
        return [comment.string for comment in extract_disallowed_comments(source, SOURCE_NAME)]
    except (tokenize.TokenError, SyntaxError) as error:
        return f"{type(error).__name__}: {error.args[0]}"


def test_disallowed_comments_extracted() -> None:
    """Only a line-1 shebang and bare tool directives pass; an untokenizable source names its error."""
    assert {source: describe_extraction(source) for source in EXTRACTIONS} == EXTRACTIONS
