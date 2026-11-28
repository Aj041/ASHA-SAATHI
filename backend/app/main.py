
from contextlib import asynccontextmanager
import os
from pathlib import Path

from dotenv import load_dotenv

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)

from app.database.db import get_db, init_db
from app.routes import router as api_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield

app = FastAPI(
    title="ASHA Saathi API",
    description="Voice-first documentation and follow-up assistant for ASHA workers",
    version="0.1.0",
    lifespan=lifespan,
)

_DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
_cors_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
] or _DEFAULT_CORS_ORIGINS

# Allow communication with the React frontend during development
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Accept", "Content-Type"]
)

app.include_router(api_router)


@app.get("/")
def root():
    return {
        "application": "ASHA Saathi",
        "message": "Your Voice. Your Records. Every Follow-up Remembered.",
        "version": "0.1.0"
    }


@app.get("/api/health")
def health_check():
    try:
        with get_db() as connection:
            connection.execute("SELECT 1").fetchone()
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Database is unavailable") from exc

    return {
        "status": "healthy",
        "service": "ASHA Saathi Backend",
        "database": "connected",
        "version": "0.1.0"
    }
