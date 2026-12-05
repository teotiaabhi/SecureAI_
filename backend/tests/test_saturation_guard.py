from types import SimpleNamespace

import pytest
from starlette.requests import Request
from starlette.responses import Response

from app.middleware import saturation_guard


def _request(path: str) -> Request:
    app = SimpleNamespace(state=SimpleNamespace(session_manager=None))
    return Request(
        {
            "type": "http",
            "method": "POST",
            "path": path,
            "root_path": "",
            "scheme": "http",
            "query_string": b"",
            "headers": [],
            "server": ("testserver", 80),
            "client": ("testclient", 123),
            "app": app,
        }
    )


def _set_memory(monkeypatch, percent: float) -> None:
    monkeypatch.setattr(
        saturation_guard,
        "get_settings",
        lambda: SimpleNamespace(
            SATURATION_MEMORY_THRESHOLD=95.0,
            SATURATION_MAX_QUEUE_DEPTH=50,
            MAX_GLOBAL_CONCURRENT_SCANS=20,
        ),
    )
    monkeypatch.setattr(
        saturation_guard.psutil,
        "virtual_memory",
        lambda: SimpleNamespace(percent=percent),
    )


@pytest.mark.asyncio
async def test_memory_pressure_does_not_block_status_requests(monkeypatch):
    _set_memory(monkeypatch, 96.0)
    middleware = saturation_guard.SaturationGuardMiddleware(app=None)

    async def call_next(_request):
        return Response("ok")

    response = await middleware.dispatch(_request("/api/v1/scan/status/123"), call_next)

    assert response.status_code == 200


@pytest.mark.asyncio
async def test_memory_pressure_still_blocks_new_scans(monkeypatch):
    _set_memory(monkeypatch, 96.0)
    middleware = saturation_guard.SaturationGuardMiddleware(app=None)

    async def call_next(_request):
        return Response("ok")

    response = await middleware.dispatch(_request("/api/v1/scan/start"), call_next)

    assert response.status_code == 503
    assert response.headers["Retry-After"] == "30"


@pytest.mark.asyncio
async def test_scan_is_allowed_below_memory_threshold(monkeypatch):
    _set_memory(monkeypatch, 90.2)
    middleware = saturation_guard.SaturationGuardMiddleware(app=None)

    async def call_next(_request):
        return Response("ok")

    response = await middleware.dispatch(_request("/api/v1/scan/start"), call_next)

    assert response.status_code == 200
