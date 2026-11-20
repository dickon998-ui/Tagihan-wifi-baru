import asyncio
from contextlib import asynccontextmanager, suppress
from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List
import uuid
from datetime import datetime


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
from lib.db import client, db, ensure_indexes
from lib.auth import ensure_admin
from routers.auth import router as auth_router
from routers.audit import router as audit_router
from routers.customer_csv import router as customer_csv_router
from routers.customers import router as customers_router
from routers.dashboard import router as dashboard_router
from routers.packages import router as packages_router
from routers.payments import router as payments_router
from routers.reports import router as reports_router
from routers.settings import router as settings_router
from routers.users import router as users_router
from routers.files import router as files_router
from lib.storage import init_storage


# Startup runs before the yield, shutdown after it. Add your own setup/teardown here.
@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.index_task = asyncio.create_task(ensure_indexes())  # background: a big index build must not block boot
    try:
        await ensure_admin()  # server baru: akun admin pertama dari env ADMIN_USERNAME/ADMIN_PASSWORD
    except Exception as exc:
        logging.getLogger(__name__).error("ensure_admin failed: %s", exc)
    await init_storage()  # logs and continues if storage is unavailable
    yield
    app.state.index_task.cancel()  # stop a build still running before its client closes
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()


# Create the main app without a prefix
app = FastAPI(lifespan=lifespan)

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class StatusCheckCreate(BaseModel):
    client_name: str

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Hello World"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)
    _ = await db.status_checks.insert_one(status_obj.model_dump())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find().to_list(1000)
    return [StatusCheck(**status_check) for status_check in status_checks]

# Feature routers — each mounts under the shared /api prefix
api_router.include_router(auth_router)
api_router.include_router(audit_router)
api_router.include_router(customer_csv_router)  # before customers: /customers/export.csv must win over /customers/{id}
api_router.include_router(customers_router)
api_router.include_router(packages_router)
api_router.include_router(payments_router)
api_router.include_router(dashboard_router)
api_router.include_router(reports_router)
api_router.include_router(settings_router)
api_router.include_router(users_router)
api_router.include_router(files_router)

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)
