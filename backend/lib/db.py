"""Shared Mongo handle — import `client`/`db` from here (server.py, routers, seed.py)."""

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

load_dotenv(Path(__file__).parent.parent / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

logger = logging.getLogger(__name__)

# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [IndexModel([("timestamp", DESCENDING)], name="timestamp_desc")],
    "users": [IndexModel([("username", ASCENDING)], name="username", unique=True)],
    "audit_logs": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("created_at", DESCENDING)], name="created_at_desc"),
    ],
    "sessions": [
        IndexModel([("user_id", ASCENDING)], name="user_id"),
        IndexModel(
            [("expires_at", ASCENDING)],
            name="expires_at_ttl",
            expireAfterSeconds=0,  # Mongo purges expired sessions automatically
        ),
    ],
    "packages": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "settings": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "files": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("customer_id", ASCENDING), ("is_deleted", ASCENDING)], name="customer_active"),
        IndexModel([("owner_id", ASCENDING)], name="owner_id"),
    ],
    "customers": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("name", ASCENDING)], name="name"),
        IndexModel([("package_id", ASCENDING)], name="package_id"),
    ],
    "payments": [
        IndexModel(
            [("customer_id", ASCENDING), ("period", ASCENDING)],
            name="customer_period",
            unique=True,  # one payment per customer per billing period
        ),
        IndexModel([("period", ASCENDING)], name="period"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:  # one at a time so a bad spec skips only itself
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index; the log line names what to fix
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)
