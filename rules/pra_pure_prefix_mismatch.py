import asyncio
import importlib
import tomllib
import typing
from pathlib import Path

import httpx


def load_pyproject(pyproject_path: Path) -> dict[str, object]:
    return tomllib.loads(pyproject_path.read_text())


# ruleid: pra-pure-prefix-mismatch
def extract_project_table(pyproject_path: Path) -> object:
    return load_pyproject(pyproject_path)["project"]


# ruleid: pra-pure-prefix-mismatch
def build_report(report_path: Path) -> str:
    with report_path.open() as report_file:
        return report_file.read()


# ruleid: pra-pure-prefix-mismatch
async def compute_status(client: httpx.AsyncClient, url: str) -> int:
    response = await client.get(url)
    return response.status_code


# ruleid: pra-pure-prefix-mismatch
def parse_module(module_name: str) -> object:
    return importlib.import_module(module_name)


# ok: pra-pure-prefix-mismatch
def derive_origin(annotation: object) -> object:
    return typing.get_origin(annotation)


# ok: pra-pure-prefix-mismatch
def extract_value(payload: dict[str, int]) -> int | None:
    return payload.get("value")


# ok: pra-pure-prefix-mismatch
def build_headers(content_length: int) -> httpx.Headers:
    return httpx.Headers({"Content-Length": str(content_length)})


# ok: pra-pure-prefix-mismatch
async def format_label(name: str) -> str:
    await asyncio.sleep(0)
    return name.upper()
