from typing import Any


def describe_wheel_version(wheel: Any, wheels: Any, parse_wheel_filename: Any) -> Any:
    # ruleid: pra-parsed-result-index
    version = parse_wheel_filename(wheel)[1]
    # ruleid: pra-parsed-result-index
    name = wheels.extract_name(wheel)[0]
    return version, name


def describe_wheel_parts(wheel: Any, tools: Any) -> Any:
    # ok: pra-parsed-result-index
    head = wheel.split(":")[0]
    # ok: pra-parsed-result-index
    version, name = tools.parse_wheel_filename(wheel)
    # ok: pra-parsed-result-index
    key = tools.parse_name(wheel)["key"]
    return head, version, name, key
