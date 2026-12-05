import threading
import time
from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest

from app.orchestration import parallel_controller
from app.orchestration.scan_diagnostics import ScanProgressWatchdog
from app.orchestration.progress_tracker import ScanProgressTracker
from app.services import usage_aggregator
from engine import worker


def test_worker_init_is_thread_safe_and_idempotent(monkeypatch):
    calls = []
    heartbeat_calls = []

    def initialize():
        calls.append(True)
        time.sleep(0.01)
        worker._initialized = True

    def start_heartbeat():
        heartbeat_calls.append(True)
        worker._heartbeat_started = True

    monkeypatch.setattr(worker, "_initialized", False)
    monkeypatch.setattr(worker, "_heartbeat_started", False)
    monkeypatch.setattr(worker, "_initialize_worker", initialize)
    monkeypatch.setattr(worker, "_start_worker_heartbeat", start_heartbeat)

    with ThreadPoolExecutor(max_workers=4) as executor:
        list(executor.map(
            lambda _: worker.worker_init(start_heartbeat=False), range(4)
        ))

    assert len(calls) == 1
    assert heartbeat_calls == []

    worker.worker_init()
    worker.worker_init()
    assert len(heartbeat_calls) == 1


def test_watchdog_only_reports_stalls_during_active_file_work():
    watchdog = ScanProgressWatchdog("test-scan", stall_threshold_s=0)
    watchdog._max_dumps = 0

    assert watchdog.check_stall() is False

    watchdog.file_started("small.py", 1, 1)
    assert watchdog.check_stall() is True

    watchdog.file_completed("small.py", 1.0, 0)
    assert watchdog.check_stall() is False


@pytest.mark.asyncio
async def test_watchdog_finishes_after_scannable_files_when_inputs_are_filtered(
    monkeypatch,
):
    monkeypatch.setattr(
        parallel_controller,
        "get_settings",
        lambda: SimpleNamespace(
            ENGINE_PER_FILE_TIMEOUT=5,
            ENGINE_MAX_FILE_SIZE_BYTES=1024,
            MEMORY_PRESSURE_THRESHOLD=85,
        ),
    )
    monkeypatch.setattr(parallel_controller, "set_scan_progress", lambda *_: None)
    monkeypatch.setattr(worker, "worker_init", lambda: None)
    monkeypatch.setattr(worker, "worker_set_total", lambda *_: None)
    monkeypatch.setattr(worker, "worker_get_profiler_snapshot", lambda: {})
    monkeypatch.setattr(
        worker,
        "worker_scan_file_safe",
        lambda *_: {
            "status": "ok",
            "findings": [],
            "elapsed_ms": 1.0,
            "pid": 1,
            "rules_executed": 1,
        },
    )

    def file(name, content):
        return SimpleNamespace(
            ingested=SimpleNamespace(
                path=name,
                filename=name,
                content=content,
            ),
            language="python",
        )

    batch = SimpleNamespace(
        files=[file("binary.bin", "\x00binary"), file("small.py", "print(1)")],
        total_size=15,
    )
    watchdog = ScanProgressWatchdog("test-scan", stall_threshold_s=0)
    watchdog._max_dumps = 0
    controller = parallel_controller.ParallelScanController(per_file_timeout=5)

    results = [
        result
        async for result in controller.scan_batches(
            [batch], scan_id="test-scan", watchdog=watchdog
        )
    ]

    assert len(results) == 1
    assert watchdog._files_total == 1
    assert watchdog._files_completed == 1
    assert watchdog.check_stall() is False


@pytest.mark.asyncio
async def test_progress_update_can_defer_commit():
    tracker = ScanProgressTracker(uuid4())
    db = SimpleNamespace(
        execute=AsyncMock(),
        commit=AsyncMock(),
    )

    await tracker.update(db, "scanning", 20.0, commit=False)
    db.commit.assert_not_awaited()

    await tracker.update(db, "reporting", 85.0)
    db.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_record_scan_completion_updates_usage_and_history():
    user_id = uuid4()
    scan_id = uuid4()
    result = MagicMock()
    result.scalar_one_or_none.return_value = user_id
    db = SimpleNamespace(
        execute=AsyncMock(return_value=result),
        add=MagicMock(),
        flush=AsyncMock(),
    )

    await usage_aggregator.record_scan_completion(
        db,
        user_id,
        tokens_used=12,
        scan_id=scan_id,
        files_scanned=1,
        duration=0.25,
    )

    db.execute.assert_awaited_once()
    history = db.add.call_args.args[0]
    assert history.scan_id == scan_id
    assert history.user_id == user_id
    assert history.tokens_used == 12
    assert history.files_scanned == 1
    assert history.duration == 0.25
    db.flush.assert_awaited_once()
