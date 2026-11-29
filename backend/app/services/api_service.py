"""Database operations used by the REST API routes."""

import json
import difflib
import sqlite3
import os
from datetime import date, datetime, timedelta, timezone
from typing import Any
from uuid import uuid4

from pydantic import ValidationError

from app.database.db import get_db
from app.models import (
    ConfirmedVisitRequest, ExtractionResponse, FollowupStatus, FollowupStatusUpdate,
    VisitCreateResponse,
)


class DraftError(Exception):
    def __init__(self, code: str, message: str, status_code: int):
        self.code, self.message, self.status_code = code, message, status_code
        super().__init__(message)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _ttl_seconds() -> int:
    try:
        value = int(os.getenv("EXTRACTION_DRAFT_TTL_SECONDS", "1800"))
    except ValueError as exc:
        raise RuntimeError("EXTRACTION_DRAFT_TTL_SECONDS must be an integer") from exc
    if not 60 <= value <= 86400:
        raise RuntimeError("EXTRACTION_DRAFT_TTL_SECONDS must be between 60 and 86400")
    return value


def _drafts_required() -> bool:
    return os.getenv("REQUIRE_EXTRACTION_DRAFT", "false").strip().lower() in {"1", "true", "yes", "on"}


def create_extraction_draft(request, response: ExtractionResponse) -> str:
    now = _utcnow()
    draft_id = str(uuid4())
    with get_db() as db:
        db.execute(
            """DELETE FROM extraction_drafts
               WHERE (consumed_at IS NULL AND expires_at <= ?) OR consumed_at < ?""",
            (now.isoformat(), (now - timedelta(days=7)).isoformat()),
        )
        db.execute("""INSERT INTO extraction_drafts
            (draft_id, original_transcript, language, visit_date, extracted_data, unresolved_fields,
             mode, created_at, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (draft_id, request.transcript, request.language.value,
             response.extracted_data.visit_date.isoformat(),
             json.dumps(response.extracted_data.model_dump(mode="json"), ensure_ascii=False),
             json.dumps(response.missing_fields), response.mode, now.isoformat(),
             (now + timedelta(seconds=_ttl_seconds())).isoformat()))
    return draft_id


def _unresolved_corrections(fields: list[str], visit) -> list[str]:
    unresolved = []
    obs = visit.observations
    for path in fields:
        if path == "beneficiary_name":
            ok = bool(visit.beneficiary_name)
        elif path == "age":
            ok = visit.age is not None
        elif path == "observations.blood_pressure":
            a, b = obs.get("systolic_bp"), obs.get("diastolic_bp")
            ok = isinstance(a, int) and isinstance(b, int) and 50 <= a <= 300 and 30 <= b <= 200 and a > b
        elif path.startswith("observations."):
            key = path.split(".", 1)[1]
            value = obs.get(key)
            bounds = {"weight_kg": (0.5, 300), "temperature_celsius": (25, 45),
                      "pregnancy_month": (1, 10), "pregnancy_weeks": (1, 45)}
            ok = isinstance(value, (int, float)) and not isinstance(value, bool)
            if ok and key in bounds:
                low, high = bounds[key]
                ok = low <= value <= high
        elif path == "services.vaccination":
            ok = "vaccination" in visit.services or obs.get("vaccination_status") in {"given", "not_given"}
        elif path == "followups":
            ok = bool(visit.followups)
        else:
            ok = False
        if not ok:
            unresolved.append(path)
    return unresolved


def _followup(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"], "visit_id": row["visit_id"],
        "beneficiary_id": row["beneficiary_id"], "beneficiary_name": row["beneficiary_name"],
        "due_date": row["due_date"], "reason": row["reason"], "status": row["status"],
    }


def list_beneficiaries(name: str | None = None) -> list[dict[str, Any]]:
    with get_db() as db:
        if name:
            query = name.strip()
            rows = db.execute(
                "SELECT * FROM beneficiaries WHERE name LIKE ? ORDER BY name, id",
                (f"%{query}%",),
            ).fetchall()
            if rows:
                return [dict(row) for row in rows]

            # Conservative same-script typo recovery for the review UI. This is
            # search assistance only; it never links or merges records.
            normalized_query = " ".join(query.casefold().split())
            if len(normalized_query) < 4:
                return []
            candidates = db.execute("SELECT * FROM beneficiaries ORDER BY name, id").fetchall()
            scored = []
            for row in candidates:
                normalized_name = " ".join(row["name"].casefold().split())
                score = difflib.SequenceMatcher(None, normalized_query, normalized_name).ratio()
                if score >= 0.78:
                    scored.append((score, row))
            scored.sort(key=lambda item: (-item[0], item[1]["name"].casefold(), item[1]["id"]))
            return [dict(row) for _, row in scored[:5]]
        else:
            rows = db.execute("SELECT * FROM beneficiaries ORDER BY name, id")
        return [dict(row) for row in rows]


def create_visit(request: ConfirmedVisitRequest) -> dict[str, Any]:
    if not request.confirmed:
        raise DraftError("unconfirmed_save", "Visit must be confirmed before saving", 400)
    draft = request.visit
    if not request.draft_id and _drafts_required():
        raise DraftError("draft_required", "An extraction draft ID is required", 400)
    if not request.draft_id and draft.unresolved_fields:
        raise ValueError("Resolve and clear unresolved_fields before saving the visit")

    with get_db() as db:
        draft_id = str(request.draft_id) if request.draft_id else None
        if draft_id:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT * FROM extraction_drafts WHERE draft_id=?", (draft_id,)).fetchone()
            if row is None:
                raise DraftError("unknown_draft", "Extraction draft was not found", 404)
            now = _utcnow().isoformat()
            if row["consumed_at"] is not None:
                raise DraftError("draft_consumed", "Extraction draft was already saved", 409)
            if row["expires_at"] <= now:
                raise DraftError("draft_expired", "Extraction draft expired; extract the transcript again", 410)
            if draft.transcript != row["original_transcript"]:
                raise DraftError("transcript_mismatch", "Transcript must match the original extraction", 422)
            if draft.language.value != row["language"] or draft.visit_date.isoformat() != row["visit_date"]:
                raise DraftError("invalid_correction", "Language and visit date must match the authoritative extraction", 422)
            blockers = json.loads(row["unresolved_fields"] or "[]")
            remaining = _unresolved_corrections(blockers, draft)
            if remaining:
                raise DraftError("unresolved_clarification", "Required corrections are missing or invalid: " + ", ".join(remaining), 422)
            # Claim inside this transaction. Any later failure rolls the claim back too.
            claimed = db.execute("UPDATE extraction_drafts SET consumed_at=? WHERE draft_id=? AND consumed_at IS NULL AND expires_at>?",
                                 (now, draft_id, now))
            if claimed.rowcount != 1:
                raise DraftError("draft_consumed", "Extraction draft was already saved or expired", 409)
        if draft.beneficiary_id is None and not request.create_beneficiary:
            raise DraftError("invalid_beneficiary", "Explicit create_beneficiary confirmation is required for a new beneficiary", 400)
        if draft.beneficiary_id is None and not draft.beneficiary_name:
            raise DraftError("invalid_beneficiary", "Beneficiary name is required when creating a beneficiary", 400)
        observations = json.dumps(draft.observations, allow_nan=False)
        if draft.beneficiary_id is not None:
            beneficiary = db.execute(
                "SELECT id FROM beneficiaries WHERE id = ?", (draft.beneficiary_id,)
            ).fetchone()
            if beneficiary is None:
                if draft_id:
                    raise DraftError("invalid_beneficiary", "Beneficiary selection was not found", 404)
                raise LookupError("Beneficiary not found")
            beneficiary_id = draft.beneficiary_id
        else:
            cursor = db.execute(
                "INSERT INTO beneficiaries (name, age, category, village) VALUES (?, ?, ?, ?)",
                (draft.beneficiary_name.strip(), draft.age,
                 draft.category.value if draft.category else "other", draft.village),
            )
            beneficiary_id = cursor.lastrowid

        cursor = db.execute(
            """INSERT INTO visits
               (beneficiary_id, visit_date, transcript, language, observations, services, notes, confirmed)
               VALUES (?, ?, ?, ?, ?, ?, ?, 1)""",
            (beneficiary_id, draft.visit_date.isoformat(), draft.transcript, draft.language.value,
             observations, json.dumps(draft.services), draft.notes),
        )
        visit_id = cursor.lastrowid
        if draft_id:
            db.execute("UPDATE extraction_drafts SET saved_visit_id=?, original_transcript=NULL, extracted_data=NULL, unresolved_fields=NULL WHERE draft_id=?",
                       (visit_id, draft_id))
        saved_followups = []
        for item in draft.followups:
            followup_cursor = db.execute(
                "INSERT INTO followups (visit_id, due_date, reason) VALUES (?, ?, ?)",
                (visit_id, item.due_date.isoformat(), item.reason),
            )
            saved_followups.append(followup_cursor.lastrowid)

        visit = dict(db.execute("SELECT * FROM visits WHERE id = ?", (visit_id,)).fetchone())
        visit["observations"] = json.loads(visit["observations"])
        visit["services"] = json.loads(visit["services"])
        visit["confirmed"] = bool(visit["confirmed"])
        followups = []
        for followup_id in saved_followups:
            row = db.execute(
                """SELECT f.*, v.beneficiary_id, b.name AS beneficiary_name
                   FROM followups f JOIN visits v ON v.id=f.visit_id
                   JOIN beneficiaries b ON b.id=v.beneficiary_id WHERE f.id=?""",
                (followup_id,),
            ).fetchone()
            followups.append(_followup(row))
        result = {"visit": visit, "beneficiary_id": beneficiary_id, "followups": followups}
        # FastAPI builds the response after this transaction commits. Check
        # validation and JSON encoding here so either failure rolls back.
        try:
            VisitCreateResponse.model_validate(result).model_dump_json()
        except ValidationError as exc:
            raise RuntimeError("Invalid saved visit response") from exc
        return result


def beneficiary_history(beneficiary_id: int) -> dict[str, Any] | None:
    with get_db() as db:
        beneficiary = db.execute(
            "SELECT * FROM beneficiaries WHERE id = ?", (beneficiary_id,)
        ).fetchone()
        if beneficiary is None:
            return None
        visits = []
        for row in db.execute(
            "SELECT * FROM visits WHERE beneficiary_id = ? AND confirmed = 1 ORDER BY visit_date DESC, id DESC",
            (beneficiary_id,),
        ):
            visit = dict(row)
            visit["observations"] = json.loads(visit["observations"])
            visit["services"] = json.loads(visit["services"])
            visit["confirmed"] = bool(visit["confirmed"])
            visit["followups"] = [
                dict(f) for f in db.execute(
                    "SELECT id, visit_id, due_date, reason, status, created_at FROM followups WHERE visit_id=? ORDER BY due_date, id",
                    (visit["id"],),
                )
            ]
            visits.append(visit)
        return {"beneficiary": dict(beneficiary), "visits": visits}


def list_followups(status: FollowupStatus | None = None, due_date: date | None = None,
                   beneficiary_id: int | None = None) -> list[dict[str, Any]]:
    clauses, params = [], []
    if status is not None:
        clauses.append("f.status = ?")
        params.append(status.value)
    if due_date is not None:
        clauses.append("f.due_date = ?")
        params.append(due_date.isoformat())
    if beneficiary_id is not None:
        clauses.append("v.beneficiary_id = ?")
        params.append(beneficiary_id)
    where = " WHERE " + " AND ".join(clauses) if clauses else ""
    with get_db() as db:
        rows = db.execute(
            """SELECT f.*, v.beneficiary_id, b.name AS beneficiary_name
               FROM followups f JOIN visits v ON v.id=f.visit_id
               JOIN beneficiaries b ON b.id=v.beneficiary_id""" + where +
            " ORDER BY f.due_date, f.id", params,
        )
        return [_followup(row) for row in rows]


def update_followup(followup_id: int, update: FollowupStatusUpdate) -> dict[str, Any] | None:
    with get_db() as db:
        cursor = db.execute("UPDATE followups SET status=? WHERE id=?", (update.status.value, followup_id))
        if cursor.rowcount == 0:
            return None
        row = db.execute(
            """SELECT f.*, v.beneficiary_id, b.name AS beneficiary_name
               FROM followups f JOIN visits v ON v.id=f.visit_id
               JOIN beneficiaries b ON b.id=v.beneficiary_id WHERE f.id=?""", (followup_id,),
        ).fetchone()
        return _followup(row)


def briefing(today: date) -> dict[str, Any]:
    records = list_followups(status=FollowupStatus.pending)
    due_today = [f for f in records if f["due_date"] == today.isoformat()]
    overdue = [f for f in records if f["due_date"] < today.isoformat()]
    relevant = due_today + overdue
    if not relevant:
        text = "You have no pending follow-ups due today or overdue."
    else:
        text = f"You have {len(due_today)} pending follow-up(s) due today and {len(overdue)} overdue."
    return {"current_date": today, "due_today_count": len(due_today),
            "overdue_count": len(overdue), "followups": relevant, "briefing_text": text}
