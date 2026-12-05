import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

from app.api.file_viewer import _get_file_content


class EmptyChunkResult:
    def scalars(self):
        return self

    def all(self):
        return []


def test_file_content_falls_back_to_the_selected_vulnerability_snippet():
    db = SimpleNamespace(execute=AsyncMock(return_value=EmptyChunkResult()))
    vulnerability = SimpleNamespace(code_snippet={"content": "dangerous_call()"})

    content = asyncio.run(
        _get_file_content(db, uuid4(), "src/app.py", vulnerability)
    )

    assert content == "dangerous_call()"
    assert db.execute.await_count == 2
