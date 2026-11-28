"""SQLite connection and initialization helpers for ASHA Saathi."""

from contextlib import contextmanager
import os
from pathlib import Path
import sqlite3
from typing import Iterator


_BACKEND_DIR = Path(__file__).resolve().parents[2]
_DEFAULT_DATA_DIR = _BACKEND_DIR / "data"
_SCHEMA_PATH = Path(__file__).resolve().with_name("schema.sql")


def _database_path() -> Path:
    """Return the configured database path, resolving relative paths from backend/."""
    configured_dir = os.getenv("DATA_DIR")
    data_dir = Path(configured_dir).expanduser() if configured_dir else _DEFAULT_DATA_DIR
    if not data_dir.is_absolute():
        data_dir = _BACKEND_DIR / data_dir
    return data_dir.resolve() / "asha_saathi.db"


def get_connection() -> sqlite3.Connection:
    """Open a configured connection; callers are responsible for closing it."""
    database_path = _database_path()
    database_path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(database_path)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


@contextmanager
def get_db() -> Iterator[sqlite3.Connection]:
    """Yield a connection and commit on success or roll back on failure."""
    connection = get_connection()
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def init_db() -> None:
    """Create the database schema safely; repeated calls preserve existing data."""
    schema = _SCHEMA_PATH.read_text(encoding="utf-8")
    with get_db() as connection:
        connection.executescript(schema)
