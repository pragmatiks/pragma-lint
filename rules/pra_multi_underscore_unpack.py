from typing import Any


def select_parts(rows: Any, record: Any) -> Any:
    # ruleid: pra-multi-underscore-unpack
    first, _, _ = rows[0]
    # ruleid: pra-multi-underscore-unpack
    _, middle, _ = record["parts"]
    return first, middle


def select_leading_parts(rows: Any) -> Any:
    # ok: pra-multi-underscore-unpack
    first, *_ = rows[0]
    # ok: pra-multi-underscore-unpack
    second, _ = rows[1]
    return first, second
