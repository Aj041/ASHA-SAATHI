
from contextlib import asynccontextmanager
import os
from pathlib import Path

from dotenv import load_dotenv

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)

from app.database.db import get_db, init_db
from app.api_security import ApiSecurityMiddleware, request_validation_error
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
app.add_exception_handler(RequestValidationError, request_validation_error)
app.add_middleware(ApiSecurityMiddleware)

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

_FRONTEND_DIST = Path(
    os.getenv("FRONTEND_DIST_DIR", str(Path(__file__).resolve().parents[2] / "frontend" / "dist"))
).resolve()
_FRONTEND_INDEX = _FRONTEND_DIST / "index.html"


@app.get("/")
def root():
    # In the Docker image the production bundle is served from this same origin.
    # Local backend development keeps the existing informational root response.
    if _FRONTEND_INDEX.is_file():
        return FileResponse(_FRONTEND_INDEX)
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


@app.get("/{path:path}", include_in_schema=False)
def frontend_fallback(path: str):
    """Serve built frontend assets and client-side routes when a bundle exists."""
    if path == "api" or path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not found")

    if not _FRONTEND_INDEX.is_file():
        raise HTTPException(status_code=404, detail="Not found")

    frontend_root = _FRONTEND_DIST.resolve()
    if any(part.startswith(".") for part in Path(path).parts):
        raise HTTPException(status_code=404, detail="Not found")
    try:
        requested_file = (frontend_root / path).resolve()
    except (OSError, RuntimeError, ValueError):
        raise HTTPException(status_code=404, detail="Not found") from None
    if not requested_file.is_relative_to(frontend_root) or any(
        part.startswith(".") for part in requested_file.relative_to(frontend_root).parts
    ):
        raise HTTPException(status_code=404, detail="Not found")
    if requested_file.is_file():
        return FileResponse(requested_file)
    return FileResponse(_FRONTEND_INDEX)
