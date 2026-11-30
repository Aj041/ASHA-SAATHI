from datetime import date, datetime
from enum import Enum
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field, computed_field, field_validator


class BeneficiaryCategory(str, Enum):
    pregnant = "pregnant"
    newborn = "newborn"
    child = "child"
    postpartum = "postpartum"
    other = "other"


class FollowupStatus(str, Enum):
    pending = "pending"
    completed = "completed"
    cancelled = "cancelled"


class Language(str, Enum):
    en_IN = "en-IN"
    hi_IN = "hi-IN"
    kn_IN = "kn-IN"


class ExtractionFieldStatus(str, Enum):
    stated = "stated"
    uncertain = "uncertain"
    missing = "missing"


class Beneficiary(BaseModel):
    id: int
    name: str = Field(min_length=1)
    age: int | None = Field(default=None, ge=0)
    category: BeneficiaryCategory = BeneficiaryCategory.other
    village: str | None = None
    created_at: datetime


class BeneficiaryCreate(BaseModel):
    name: str = Field(min_length=1)
    age: int | None = Field(default=None, ge=0)
    category: BeneficiaryCategory = BeneficiaryCategory.other
    village: str | None = None

    @field_validator("name")
    @classmethod
    def trim_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("name must not be blank")
        return value


class VisitExtractionRequest(BaseModel):
    transcript: str = Field(min_length=1)
    language: Language = Language.en_IN
    visit_date: date | None = None

    @field_validator("transcript")
    @classmethod
    def trim_transcript(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("transcript must not be blank")
        return value


class FollowupDraft(BaseModel):
    due_date: date
    reason: str = Field(min_length=1)
    @field_validator("reason")
    @classmethod
    def trim_reason(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("reason must not be blank")
        return value


class StructuredVisitDraft(BaseModel):
    beneficiary_id: int | None = Field(default=None, gt=0)
    beneficiary_name: str | None = None
    age: int | None = Field(default=None, ge=0)
    category: BeneficiaryCategory | None = None
    village: str | None = None
    visit_date: date
    language: Language = Language.en_IN
    transcript: str = Field(min_length=1)
    observations: dict[str, Any] = Field(default_factory=dict)
    services: list[str] = Field(default_factory=list)
    notes: str | None = None
    followups: list[FollowupDraft] = Field(default_factory=list)
    unresolved_fields: list[str] = Field(default_factory=list)

    @field_validator("beneficiary_name")
    @classmethod
    def trim_name(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("beneficiary_name must not be blank")
        return value

    @field_validator("transcript")
    @classmethod
    def validate_transcript(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("transcript must not be blank")
        return value

    @field_validator("observations")
    @classmethod
    def validate_observations(cls, value: dict[str, Any]) -> dict[str, Any]:
        bounds = {"weight_kg": (0.5, 300), "temperature_celsius": (25, 45),
                  "pregnancy_month": (1, 10), "pregnancy_weeks": (1, 45),
                  "systolic_bp": (50, 300), "diastolic_bp": (30, 200)}
        for key, (minimum, maximum) in bounds.items():
            item = value.get(key)
            if item is not None and (isinstance(item, bool) or not isinstance(item, (int, float)) or not minimum <= item <= maximum):
                raise ValueError(f"observations.{key} is outside the accepted range")
        systolic, diastolic = value.get("systolic_bp"), value.get("diastolic_bp")
        if systolic is not None and diastolic is not None and systolic <= diastolic:
            raise ValueError("systolic_bp must exceed diastolic_bp")
        status = value.get("vaccination_status")
        if status is not None and status not in {"given", "not_given"}:
            raise ValueError("vaccination_status must be given or not_given")
        return value


class ExtractionResponse(BaseModel):
    draft_id: str | None = None
    extracted_data: StructuredVisitDraft
    field_status: dict[str, ExtractionFieldStatus]
    missing_fields: list[str]
    clarification_questions: list[str]
    needs_clarification: bool
    confirmation_text: str
    mode: Literal["ai", "demo"]
    # Additive provenance. Keys use the existing canonical field paths and
    # values are verbatim transcript excerpts only when they are available.
    field_evidence: dict[str, str] = Field(default_factory=dict)
    field_sources: dict[str, Literal["deterministic", "groq"]] = Field(default_factory=dict)
    extraction_source: Literal["deterministic", "groq"] = "deterministic"

    @computed_field
    @property
    def is_demo_mode(self) -> bool:
        return self.mode == "demo"


class ConfirmedVisitRequest(BaseModel):
    visit: StructuredVisitDraft
    confirmed: bool
    create_beneficiary: bool = False
    draft_id: UUID | None = None


class Followup(BaseModel):
    id: int
    visit_id: int
    beneficiary_id: int
    beneficiary_name: str
    due_date: date
    reason: str
    status: FollowupStatus


class FollowupStatusUpdate(BaseModel):
    status: FollowupStatus


class SavedVisit(BaseModel):
    id: int
    beneficiary_id: int
    visit_date: date
    transcript: str
    language: Language
    observations: dict[str, Any]
    services: list[str]
    notes: str | None
    confirmed: bool
    created_at: datetime


class VisitCreateResponse(BaseModel):
    visit: SavedVisit
    beneficiary_id: int
    followups: list[Followup]


class BeneficiaryHistory(BaseModel):
    beneficiary: Beneficiary
    visits: list[dict[str, Any]]


class BriefingResponse(BaseModel):
    current_date: date
    due_today_count: int
    overdue_count: int
    followups: list[Followup]
    briefing_text: str


__all__ = [name for name in globals() if not name.startswith("_")]
