from typing import Any


def describe_field(field: Any, edges: Any, lookup: Any) -> Any:
    # ruleid: pra-optional-tuple-index
    key = field[0] if field else None
    # ruleid: pra-optional-tuple-index
    value = field[1] if field else None
    # ruleid: pra-optional-tuple-index
    blank = field is None or not field[1]
    # ruleid: pra-optional-tuple-index
    present = field is not None and field[0] == "x"
    # ruleid: pra-optional-tuple-index
    left, right = lookup(edges) or (None, None)
    return key, value, blank, present, left, right


def describe_guarded_field(field: Any, lines: Any) -> Any:
    # ok: pra-optional-tuple-index
    key = field[0] if field else None
    # ok: pra-optional-tuple-index
    if not lines or lines[0] != "---":
        return None
    # ok: pra-optional-tuple-index
    kept = [line for line in lines if line[0] != "#"]
    return key, kept
