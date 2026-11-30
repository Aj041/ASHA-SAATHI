from datetime import date, datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, Query, status

from app.models import (
    Beneficiary, BeneficiaryHistory, BriefingResponse, ConfirmedVisitRequest, ExtractionResponse,
    Followup, FollowupStatus, FollowupStatusUpdate, VisitCreateResponse,
    VisitExtractionRequest,
)
from app.services import api_service, extraction_service

router = APIRouter(prefix="/api")


@router.get("/beneficiaries", response_model=list[Beneficiary])
def beneficiaries(
    name: str | None = Query(default=None, max_length=100),
    q: str | None = Query(default=None, max_length=100),
):
    # `q` remains as a compatibility alias for the frontend branch.
    return api_service.list_beneficiaries(name if name is not None else q)


@router.post("/visits", response_model=VisitCreateResponse, status_code=status.HTTP_201_CREATED)
def save_visit(request: ConfirmedVisitRequest):
    try:
        return api_service.create_visit(request)
    except api_service.DraftError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid visit data") from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Beneficiary not found") from exc


@router.get("/beneficiaries/{beneficiary_id}/history", response_model=BeneficiaryHistory)
def beneficiary_history(beneficiary_id: int):
    result = api_service.beneficiary_history(beneficiary_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Beneficiary not found")
    return result


@router.get("/followups", response_model=list[Followup])
def followups(
    status_filter: FollowupStatus | None = Query(default=None, alias="status"),
    due_date: date | None = None,
    beneficiary_id: int | None = Query(default=None, gt=0),
):
    return api_service.list_followups(status_filter, due_date, beneficiary_id)


@router.patch("/followups/{followup_id}", response_model=Followup)
def patch_followup(followup_id: int, update: FollowupStatusUpdate):
    result = api_service.update_followup(followup_id, update)
    if result is None:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    return result


@router.get("/briefing", response_model=BriefingResponse)
def daily_briefing():
    today = datetime.now(ZoneInfo("Asia/Kolkata")).date()
    return api_service.briefing(today)


@router.post("/visits/extract", response_model=ExtractionResponse)
def extract_visit(request: VisitExtractionRequest):
    response = extraction_service.extract_visit(request)
    draft_id = api_service.create_extraction_draft(request, response)
    return response.model_copy(update={"draft_id": draft_id})
