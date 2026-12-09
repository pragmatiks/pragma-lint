from typing import Any

import pytest


# ruleid: pra-no-test-double-fixture
pytestmark = pytest.mark.usefixtures("monkeypatch")
# ruleid: pra-no-test-double-fixture
pytestmark_list = [pytest.mark.usefixtures("session_mocker")]


# ruleid: pra-no-test-double-fixture
def test_parameter(monkeypatch: Any) -> None:
    assert monkeypatch


# ruleid: pra-no-test-double-fixture
def test_annotated(monkeypatch: pytest.MonkeyPatch) -> None:
    assert monkeypatch


# ruleid: pra-no-test-double-fixture
async def test_async(mocker: Any) -> None:
    assert mocker


# ruleid: pra-no-test-double-fixture
@pytest.fixture
def patched(class_mocker: Any, module_mocker: Any, package_mocker: Any) -> Any:
    return class_mocker, module_mocker, package_mocker


# ruleid: pra-no-test-double-fixture
@pytest.mark.usefixtures("mocker")
def test_usefixtures() -> None:
    assert True


def test_dynamic(request: pytest.FixtureRequest) -> None:
    # ruleid: pra-no-test-double-fixture
    assert request.getfixturevalue("monkeypatch")


# ok: pra-no-test-double-fixture
def test_named_like_double(monkeypatched_value: str, mock_server_url: str, mockery: str) -> None:
    assert monkeypatched_value
    assert mock_server_url
    assert mockery


# ok: pra-no-test-double-fixture
@pytest.mark.usefixtures("tmp_path")
def test_real_fixture(request: pytest.FixtureRequest) -> None:
    # ok: pra-no-test-double-fixture
    assert request.getfixturevalue("tmp_path")
    # ok: pra-no-test-double-fixture
    assert "monkeypatch mocker"
