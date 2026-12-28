from datetime import datetime
from typing import Any

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator
from pydantic_core import PydanticCustomError

from app import employment_types, names


# ── Auth (matches frontend Login / Register fields) ──────────────────────────

class RegisterRequest(BaseModel):
    name: str = Field(max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    confirmPassword: str | None = Field(default=None, alias="confirmPassword")
    confirm_password: str | None = None
    company: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=120)
    country: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=30)

    model_config = {"populate_by_name": True}

    @field_validator("name")
    @classmethod
    def name_is_valid(cls, value: str) -> str:
        # Letters, spaces, hyphens and apostrophes only. The trimmed name is what gets stored.
        if names.check(value):
            raise PydanticCustomError("name_invalid", names.MESSAGE)
        return names.normalise(value)

    @field_validator("password")
    @classmethod
    def password_not_only_whitespace(cls, value: str) -> str:
        # Only decides whether to refuse; the password is returned exactly as received (never trimmed), so what is
        # hashed is what the user typed. Spaces, tabs, newlines and other Unicode whitespace alone are not a password.
        if not value.strip():
            raise PydanticCustomError("password_only_whitespace", "Password cannot contain only spaces.")
        return value

    @model_validator(mode="after")
    def passwords_match(self):
        confirm = self.confirmPassword or self.confirm_password
        if confirm is not None and confirm != self.password:
            raise ValueError("Passwords do not match")
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    password: str = Field(min_length=6, max_length=128)
    confirmPassword: str | None = None

    @model_validator(mode="after")
    def passwords_match(self):
        if self.confirmPassword is not None and self.confirmPassword != self.password:
            raise ValueError("Passwords do not match")
        return self


class ChangePasswordRequest(BaseModel):
    current_password: str
    password: str = Field(min_length=6, max_length=128)
    confirmPassword: str | None = None

    @model_validator(mode="after")
    def passwords_match(self):
        if self.confirmPassword is not None and self.confirmPassword != self.password:
            raise ValueError("Passwords do not match")
        return self


class ProfileUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=30)
    company: str | None = Field(default=None, max_length=255)


class AvatarUpdateRequest(BaseModel):
    image: str = Field(max_length=400_000)  # data URL, resized client-side


class UserOut(BaseModel):
    id: str
    client_id: str
    name: str
    email: EmailStr
    company: str | None = None
    city: str | None = None
    country: str | None = None
    phone: str | None = None
    avatar: str | None = None
    plan: str = "Free"
    plan_status: str = "Active"
    tour_completed: bool = True
    created_at: datetime
    role: str = "Admin"  # "Admin" for an owner; "Admin" or "Member" for someone invited into a workspace
    is_workspace_member: bool = False  # True when this account works inside another owner's workspace
    is_super_admin: bool = False  # lets the UI show the Admin Panel link; the server checks it again on every /api/admin call

    model_config = {"from_attributes": True}


class RegisterResponse(BaseModel):
    """Sign-up creates an unverified account: no access token is issued until the email link is opened."""

    message: str
    email: EmailStr
    email_sent: bool


class VerifyEmailRequest(BaseModel):
    token: str = Field(min_length=10, max_length=200)


class ResendVerificationRequest(BaseModel):
    email: EmailStr


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ── Jobs (matches frontend Create Job fields) ────────────────────────────────

class JobCreate(BaseModel):
    title: str = Field(max_length=255)
    department: str | None = None
    location: str | None = None
    # One type as a string, several as a list (or a comma-separated string); "employmentTypes" is the list-only alias.
    employmentType: str | list[str] | None = Field(default=None, alias="employmentType")
    employmentTypes: list[str] | None = None
    type: str | None = None  # frontend field name fallback
    experience: str | None = None
    description: str | None = None
    skills: str | None = None
    responsibilities: str | None = None
    qualifications: str | None = None
    status: str = "Published"

    model_config = {"populate_by_name": True}

    @field_validator("title")
    @classmethod
    def _title_is_usable(cls, value: str) -> str:
        # Same minimum as before (2 characters), but judged on the trimmed text and worded so the message names the field:
        # a bare "String should have at least 2 characters" does not say which input is wrong, and two spaces used to pass.
        title = value.strip()
        if not title:
            raise PydanticCustomError("job_title_required", "Job title is required.")
        if len(title) < 2:
            raise PydanticCustomError("job_title_too_short", "Job title must be at least 2 characters.")
        return title

    @model_validator(mode="after")
    def _check_employment(self):
        employment_types.normalize(self.employmentTypes or self.employmentType or self.type)  # 422 on an unknown type
        return self

    @property
    def employment_type(self) -> str:
        """The canonical stored value: "Full-time" or "Full-time, Contract"."""
        return employment_types.join(employment_types.normalize(self.employmentTypes or self.employmentType or self.type))


class JobGenerateRequest(BaseModel):
    # Length and relevance are checked by app.job_prompt.check, so an empty or missing prompt gets a readable message.
    prompt: str | None = Field(default=None, max_length=2000)


class SkillSuggestRequest(BaseModel):
    title: str = Field(default="", max_length=255)
    experience: str = Field(default="", max_length=255)
    # What is already in Required Skills (comma-separated), so it is not suggested again.
    skills: str = Field(default="", max_length=4000)


class SkillSuggestOut(BaseModel):
    skills: list[str] = []


class JobGenerateOut(BaseModel):
    title: str = ""
    department: str = ""
    location: str = ""
    employmentType: str = "Full-time"
    experience: str = ""
    skills: str = ""
    responsibilities: str = ""
    qualifications: str = ""
    description: str = ""


class JobUpdate(BaseModel):
    title: str | None = None
    department: str | None = None
    location: str | None = None
    employmentType: str | list[str] | None = None
    employmentTypes: list[str] | None = None
    experience: str | None = None
    description: str | None = None
    skills: str | None = None
    responsibilities: str | None = None
    qualifications: str | None = None
    status: str | None = None

    model_config = {"populate_by_name": True}

    @field_validator("employmentType", "employmentTypes")
    @classmethod
    def _check_employment(cls, v):
        if v is not None:
            employment_types.normalize(v)  # 422 on an unknown type
        return v


class JobOut(BaseModel):
    id: str
    job_code: str
    client_id: str
    title: str
    department: str | None = None
    location: str | None = None
    employment_type: str
    employment_types: list[str] = []
    experience: str | None = None
    description: str | None = None
    skills: str | None = None
    responsibilities: str | None = None
    qualifications: str | None = None
    status: str
    candidates: int = 0
    avgScore: float = 0
    created_at: datetime

    model_config = {"from_attributes": True}


class JobRequirementOut(BaseModel):
    """Structured job requirements (title, skills, qualifications...) for one job."""
    job_id: str
    job_code: str
    client_id: str
    title: str
    description: str | None = None
    skills: str | None = None
    responsibilities: str | None = None
    qualifications: str | None = None
    experience: str | None = None
    location: str | None = None
    employment_type: str
    department: str | None = None


# ── Candidates / Screening ───────────────────────────────────────────────────

class CandidateWorkflowUpdate(BaseModel):
    humanEvaluation: str | None = Field(default=None, alias="humanEvaluation")
    human_evaluation: str | None = None
    humanNote: str | None = Field(default=None, alias="humanNote")
    human_note: str | None = None
    availability: str | None = None

    model_config = {"populate_by_name": True}


class CandidateOut(BaseModel):
    id: str
    job_id: str | None = None
    job_code: str | None = None
    client_id: str | None = None
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    job: str | None = None
    location: str | None = None
    score: float | None = None
    status: str
    screening_status: str
    resume_filename: str | None = None
    resume_url: str | None = None
    strengths: list[Any] | None = None
    weaknesses: list[Any] | None = None
    breakdown: dict[str, Any] | None = None
    score_details: dict[str, Any] | None = None
    skills: list[Any] | None = None
    education: list[Any] | None = None
    experience_history: list[Any] | None = None
    remarks: str | None = None
    summary: str | None = None
    risk: str | None = None
    growth_pattern: str | None = None
    interview_questions: list[str] | None = None
    ai_confidence: str | None = None
    human_evaluation: str | None = None
    human_note: str | None = None
    human_notes: dict[str, str] | None = None  # one note per action: Shortlisted, Human Review, Rejected
    availability: str | None = None
    screened_on: datetime | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class UploadResponse(BaseModel):
    message: str
    client_id: str
    job_id: str
    job_code: str
    uploaded: list[dict[str, Any]]
    status: str


class ScreeningUsage(BaseModel):
    plan: str
    limit: int | None  # None = no monthly cap (Enterprise)
    used: int  # profiles whose AI screening completed this cycle
    pending: int  # resumes still being screened (reserved against the allowance)
    remaining: int | None
    period_start: datetime
    period_end: datetime


class DashboardTotals(BaseModel):
    jobsAdded: int
    candidatesScreened: int
    awaitingReview: int
    humanReviewed: int = 0
    averageMatchScore: float
    # Real AI timing: created_at (upload/API start) → screened_on (result received)
    timedCandidates: int = 0
    totalAiSeconds: float = 0.0
    avgAiSeconds: float = 0.0
    totalAiHours: float = 0.0
    avgAiMinutes: float = 0.0
    timeSavedHours: float = 0.0


class ScreeningChartPoint(BaseModel):
    month: str
    screened: int
    shortlisted: int
    review: int = 0
    rejected: int = 0


class ScreeningOverviewResponse(BaseModel):
    points: list[ScreeningChartPoint]


class PipelineStage(BaseModel):
    stage: str
    count: int
    color: str


class PipelineResponse(BaseModel):
    stages: list[PipelineStage]


class HiringActivityItem(BaseModel):
    id: str
    type: str
    title: str
    description: str
    user: str
    timestamp: str
    icon: str


class HiringActivityResponse(BaseModel):
    activities: list[HiringActivityItem]
    # Real totals over every event, counted before the feed is trimmed to `limit` (the page shows the newest events only).
    total: int = 0
    counts: dict[str, int] = {}
    performers: dict[str, int] = {}


# ── Contact form ─────────────────────────────────────────────────────────────

class ContactRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    subject: str = Field(min_length=1, max_length=120)
    message: str = Field(min_length=10, max_length=2000)
    website: str | None = Field(default=None, max_length=200)  # honeypot: real visitors never see or fill it


class InviteCreateRequest(BaseModel):
    email: EmailStr
    role: str = Field(default="Member", pattern="^(Admin|Member)$")


class InvitePreview(BaseModel):
    email: EmailStr
    role: str
    workspace: str
    invited_by: str
    existing_account: bool = False  # True when the invited email already has a HireScop account (they sign in with their password)


class InviteAcceptRequest(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    name: str = Field(default="", max_length=120)  # needed only when the email has no account yet
    password: str = Field(min_length=6, max_length=128)
