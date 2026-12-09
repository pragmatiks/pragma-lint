from typing import Any


async def apply_schema(self: Any, cls: Any, wheel: Any, path: Any, extract_transaction_return: Any) -> Any:
    # ruleid: pra-pure-call-result-dropped
    extract_transaction_return(wheel, "apply")
    # ruleid: pra-pure-call-result-dropped
    self.parse_resource_id(wheel)
    # ruleid: pra-pure-call-result-dropped
    await compute_digest(path)
    # ruleid: pra-pure-call-result-dropped
    build_message(
        wheel,
        path,
    )
    # ruleid: pra-pure-call-result-dropped
    _ = parse_resource_id(wheel)
    # ruleid: pra-pure-call-result-dropped
    _ = await self.compute_digest(path)
    # ruleid: pra-pure-call-result-dropped
    _ = cls.build_message(wheel, path)


def compute_digest(path: Any) -> Any:
    return path


def build_message(wheel: Any, path: Any) -> Any:
    return wheel, path


def parse_resource_id(wheel: Any) -> Any:
    return wheel


async def use_results(wheel: Any, path: Any, parser: Any, future: Any, tools: Any) -> Any:
    # ok: pra-pure-call-result-dropped
    result = tools.extract_transaction_return(wheel, "apply")
    # ok: pra-pure-call-result-dropped
    tools.handle(tools.parse_resource_id(wheel))
    # ok: pra-pure-call-result-dropped
    message = tools.build_message(
        wheel,
        path,
    )
    values = [
        # ok: pra-pure-call-result-dropped
        tools.compute_digest(path),
    ]
    # ok: pra-pure-call-result-dropped
    tools.build_message(wheel).send()
    # ok: pra-pure-call-result-dropped
    parser.parse_args()
    # ok: pra-pure-call-result-dropped
    future.exception()
    # ok: pra-pure-call-result-dropped
    _, digest = tools.parse_pair(wheel)
    # ok: pra-pure-call-result-dropped
    _ = parser.parse_args()
    # ok: pra-pure-call-result-dropped
    _ = tools.build_message(wheel)
    return result, message, values, digest
