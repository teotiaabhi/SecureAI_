import asyncio
import base64
from io import BytesIO
import os
import shutil
from types import SimpleNamespace
import zipfile

import pytest
from fastapi import HTTPException, UploadFile

from app.api.scans import _validate_upload_sizes
from app.orchestration.zip_extractor import ZipExtractor
from app.services import ingestion
from app.services.ingestion_v2 import RepoIngestionService
from engine.file_classifier import classify_language


def _upload(filename: str, size: int) -> UploadFile:
    uploaded_file = UploadFile(filename=filename, file=BytesIO())
    uploaded_file.size = size
    return uploaded_file


def test_multiple_uploads_use_upload_file_limit():
    settings = SimpleNamespace(UPLOAD_MAX_FILE_SIZE_MB=5)
    files = [
        _upload("first.py", 2 * 1024 * 1024),
        _upload("second.ts", 4 * 1024 * 1024),
    ]

    assert _validate_upload_sizes(files, settings) is False


def test_zip_upload_uses_archive_limit_not_regular_file_limit():
    settings = SimpleNamespace(UPLOAD_MAX_FILE_SIZE_MB=5)

    assert _validate_upload_sizes(
        [_upload("project.ZIP", 20 * 1024 * 1024)],
        settings,
    )


@pytest.mark.parametrize(
    ("language", "expected_extension", "expected_classification"),
    [
        ("TypeScript", ".ts", "typescript"),
        ("Python", ".py", "python"),
        ("C#", ".cs", "csharp"),
        ("C++", ".cpp", "cpp"),
        ("Shell", ".sh", "shell"),
    ],
)
def test_pasted_code_uses_selected_language_extension_and_is_scannable(
    language, expected_extension, expected_classification
):
    files = ingestion.ingest_paste(
        "print('scan this')",
        filename="paste.txt",
        language=language.lower(),
    )

    assert len(files) == 1
    assert files[0].filename == f"paste{expected_extension}"
    assert files[0].path == files[0].filename
    assert files[0].extension == expected_extension
    assert classify_language(files[0].path) == expected_classification


def test_upload_size_limits_reject_oversized_files():
    settings = SimpleNamespace(UPLOAD_MAX_FILE_SIZE_MB=5)

    with pytest.raises(HTTPException) as file_error:
        _validate_upload_sizes(
            [_upload("large.py", 6 * 1024 * 1024)],
            settings,
        )
    assert file_error.value.status_code == 413

    with pytest.raises(HTTPException) as zip_error:
        _validate_upload_sizes(
            [_upload("large.zip", 501 * 1024 * 1024)],
            settings,
        )
    assert zip_error.value.status_code == 413


def test_regular_upload_ingestion_uses_upload_file_limit(monkeypatch):
    monkeypatch.setattr(
        ingestion,
        "get_settings",
        lambda: SimpleNamespace(MAX_FILES_PER_SCAN=100, MAX_FILE_SIZE_MB=1),
    )
    content = b"print('scan me')\n" * 150_000
    files = [
        UploadFile(
            filename="large.py",
            file=BytesIO(content),
        ),
        UploadFile(
            filename="second.py",
            file=BytesIO(b"print('also scan me')\n"),
        ),
    ]

    ingested = asyncio.run(
        ingestion.ingest_upload(files, max_file_size_mb=5)
    )

    assert [file.filename for file in ingested] == ["large.py", "second.py"]
    assert all(not file.errors for file in ingested)


def test_zip_ingestion_upload_limit_does_not_change_repo_limit(tmp_path, monkeypatch):
    monkeypatch.setattr(
        ingestion,
        "get_settings",
        lambda: SimpleNamespace(MAX_FILE_SIZE_MB=1),
    )
    file_path = tmp_path / "main.py"
    file_path.write_bytes(base64.b64encode(os.urandom(2 * 1024 * 1024)))
    archive_path = tmp_path / "project.zip"
    with zipfile.ZipFile(archive_path, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.write(file_path, "src/main.py")

    service = RepoIngestionService.__new__(RepoIngestionService)
    service._max_files = 10
    service._max_file_size = 1024 * 1024
    service._extractor = ZipExtractor(
        max_extracted_size_mb=5,
        max_file_count=10,
        max_compression_ratio=100,
        temp_dir=str(tmp_path),
    )

    regular_repo_files = asyncio.run(
        service._walk_directory_streaming(str(tmp_path))
    )
    uploaded_zip_files, extracted_dir = asyncio.run(
        service.ingest_zip_secure(
            str(archive_path),
            max_file_size_mb=5,
        )
    )

    assert regular_repo_files == []
    assert [file.filename for file in uploaded_zip_files] == ["main.py"]
    assert not uploaded_zip_files[0].errors
    shutil.rmtree(extracted_dir)
