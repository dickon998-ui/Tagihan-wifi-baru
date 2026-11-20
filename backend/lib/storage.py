"""Emergent managed object storage (privat — file hanya disajikan lewat endpoint backend yang butuh login)."""

import asyncio
import logging
import os

import requests

logger = logging.getLogger(__name__)

# `or`, not a default= argument: the platform sets this to "" when it has no value.
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "tagihan-wifi"

_storage_key: str | None = None


class StorageError(Exception):
    """Penyimpanan file tidak tersedia / gagal."""


def _init(force: bool = False) -> str:
    global _storage_key
    if _storage_key and not force:
        return _storage_key
    key = os.environ.get("EMERGENT_LLM_KEY")
    if not key:
        raise StorageError("EMERGENT_LLM_KEY belum diatur")
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": key}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    return _storage_key


def _request(method: str, path: str, **kwargs) -> requests.Response:
    """Call the storage API; on 404 for a stale storage_key re-init once and retry."""
    for attempt in range(2):
        key = _init(force=attempt == 1)
        headers = {"X-Storage-Key": key, **kwargs.pop("headers", {})}
        resp = requests.request(method, f"{STORAGE_URL}/objects/{path}", headers=headers, **kwargs)
        if resp.status_code == 404 and attempt == 0:
            kwargs["headers"] = {k: v for k, v in headers.items() if k != "X-Storage-Key"}
            continue
        resp.raise_for_status()
        return resp
    raise StorageError("File tidak ditemukan di penyimpanan")


def _put(path: str, data: bytes, content_type: str) -> dict:
    return _request("PUT", path, headers={"Content-Type": content_type}, data=data, timeout=120).json()


def _get(path: str) -> tuple[bytes, str]:
    resp = _request("GET", path, timeout=60)
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


async def init_storage() -> None:
    try:
        await asyncio.to_thread(_init)
        logger.info("Object storage initialized")
    except Exception as exc:  # app tetap jalan tanpa storage
        logger.error("Object storage init failed: %s", exc)


async def put_object(path: str, data: bytes, content_type: str) -> dict:
    try:
        return await asyncio.to_thread(_put, path, data, content_type)
    except StorageError:
        raise
    except Exception as exc:
        logger.error("Storage upload failed: %s", exc)
        raise StorageError("Gagal mengunggah file ke penyimpanan") from exc


async def get_object(path: str) -> tuple[bytes, str]:
    try:
        return await asyncio.to_thread(_get, path)
    except StorageError:
        raise
    except Exception as exc:
        logger.error("Storage download failed: %s", exc)
        raise StorageError("Gagal mengambil file dari penyimpanan") from exc
