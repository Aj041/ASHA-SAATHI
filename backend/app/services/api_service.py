"""Database operations used by the REST API routes."""

import json
import sqlite3
from datetime import date
from typing import Any

from app.database.db import get_db
from app.models import ConfirmedVisitRequest, FollowupStatus, FollowupStatusUpdate


def _followup(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"], "visit_id": row["visit_id"],
        "beneficiary_id": row["beneficiary_id"], "beneficiary_name": row["beneficiary_name"],
        "due_date": row["due_date"], "reason": row["reason"], "status": row["status"],
    }


def list_beneficiaries(name: str | None = None) -> list[dict[str, Any]]:
    with get_db() as db:
        if name:
            rows = db.execute(
                "SELECT * FROM beneficiaries WHERE name LIKE ? ORDER BY name, id",
                (f"%{name.strip()}%",),
            )
        else:
            rows = db.execute("SELECT * FROM beneficiaries ORDER BY name, id")
        return [dict(row) for row in rows]


def create_visit(request: ConfirmedVisitRequest) -> dict[str, Any]:
    if not request.confirmed:
        raise ValueError("Visit must be confirmed before saving")
    draft = request.visit
    if draft.unresolved_fields:
        raise ValueError("Resolve and clear unresolved_fields before saving the visit")
    if draft.beneficiary_id is None and not request.create_beneficiary:
        raise ValueError("Explicit create_beneficiary confirmation is required for a new beneficiary")
    if draft.beneficiary_id is None and not draft.beneficiary_name:
        raise ValueError("Beneficiary name is required when creating a beneficiary")

    with get_db() as db:
        if draft.beneficiary_id is not None:
            beneficiary = db.execute(
                "SELECT id FROM beneficiaries WHERE id = ?", (draft.beneficiary_id,)
            ).fetchone()
            if beneficiary is None:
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
             json.dumps(draft.observations), json.dumps(draft.services), draft.notes),
        )
        visit_id = cursor.lastrowid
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
        return {"visit": visit, "beneficiary_id": beneficiary_id, "followups": followups}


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
