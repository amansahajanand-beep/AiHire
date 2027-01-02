import uuid
from datetime import datetime

from sqlalchemy import String, Text, Integer, Float, Boolean, DateTime, ForeignKey, JSON, LargeBinary, UniqueConstraint, false
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    client_id: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    company: Mapped[str | None] = mapped_column(String(255), nullable=True)
    city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    country: Mapped[str | None] = mapped_column(String(120), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    avatar: Mapped[str | None] = mapped_column(Text, nullable=True)  # small resized image as a data URL
    plan: Mapped[str] = mapped_column(String(60), default="Free", server_default="Free")
    plan_status: Mapped[str] = mapped_column(String(30), default="Active", server_default="Active")
    # The first-login platform tour is shown while this is False; finishing or skipping it sets it True. Accounts that
    # existed before the column was added were backfilled True (see _ensure_user_tour_column), so only new sign-ups see it.
    tour_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    # New sign-ups start unverified and cannot log in until they open the emailed link. Accounts that existed before these
    # columns were added are backfilled True (see _ensure_user_verification_columns). Only a SHA-256 hash of the link token is
    # stored, never the token itself.
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    email_verification_token_hash: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    email_verification_expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    email_verification_sent_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    # Workspace sharing: NULL = this account owns its own workspace (its jobs, candidates, plan). Otherwise this account is a
    # member the owner invited, and works on the owner's data. Accounts that existed before these columns were added are owners.
    owner_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    role: Mapped[str] = mapped_column(String(20), default="Admin", server_default="Admin")  # "Admin" | "Member"
    # Platform super admin: the HireScop operator's own accounts, who may open the Admin Panel (/api/admin). This is NOT the workspace
    # `role` above ("Admin" there only means "owner of a workspace", which every normal account is). It is never set by sign-up or by
    # any API: only scripts/make_super_admin.py, run on the server, switches it on.
    is_super_admin: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())

    jobs: Mapped[list["Job"]] = relationship(back_populates="owner", cascade="all, delete-orphan")
    candidates: Mapped[list["Candidate"]] = relationship(back_populates="owner", cascade="all, delete-orphan")
    workspace_owner: Mapped["User | None"] = relationship("User", remote_side="User.id", foreign_keys="User.owner_id")

    @property
    def workspace_owner_id(self) -> str:
        """Whose jobs and candidates this account works on: its own, or the inviting owner's."""
        return self.owner_id or self.id

    @property
    def workspace_client_id(self) -> str:
        return self.workspace_owner.client_id if self.owner_id and self.workspace_owner else self.client_id

    @property
    def workspace_plan_owner(self) -> "User":
        """The account whose plan and billing apply: the owner for a member, the account itself otherwise."""
        return self.workspace_owner if self.owner_id and self.workspace_owner else self


class WorkspaceInvite(Base):
    """An emailed invitation to join an owner's workspace. Only a SHA-256 hash of the link token is stored."""

    __tablename__ = "workspace_invites"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    email: Mapped[str] = mapped_column(String(255), index=True)
    role: Mapped[str] = mapped_column(String(20), default="Member")
    token_hash: Mapped[str] = mapped_column(String(64), index=True)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending | accepted | revoked
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    accepted_user_id: Mapped[str | None] = mapped_column(String(36), nullable=True)


class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    job_code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    client_id: Mapped[str] = mapped_column(String(32), index=True)

    title: Mapped[str] = mapped_column(String(255))
    department: Mapped[str | None] = mapped_column(String(120), nullable=True)
    location: Mapped[str | None] = mapped_column(String(255), nullable=True)
    employment_type: Mapped[str] = mapped_column(String(50), default="Full-time")
    experience: Mapped[str | None] = mapped_column(String(120), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    skills: Mapped[str | None] = mapped_column(Text, nullable=True)
    responsibilities: Mapped[str | None] = mapped_column(Text, nullable=True)
    qualifications: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="Published")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    owner: Mapped["User"] = relationship(back_populates="jobs")
    candidates: Mapped[list["Candidate"]] = relationship(back_populates="job", cascade="all, delete-orphan")


class Candidate(Base):
    __tablename__ = "candidates"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    client_id: Mapped[str] = mapped_column(String(32), index=True)
    job_id: Mapped[str] = mapped_column(ForeignKey("jobs.id"), index=True)

    name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    resume_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    file_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    resume_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="Pending")
    screening_status: Mapped[str] = mapped_column(String(50), default="queued")  # queued|processing|completed|failed

    strengths: Mapped[list | None] = mapped_column(JSON, nullable=True)
    weaknesses: Mapped[list | None] = mapped_column(JSON, nullable=True)
    breakdown: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    skills: Mapped[list | None] = mapped_column(JSON, nullable=True)
    education: Mapped[list | None] = mapped_column(JSON, nullable=True)
    experience_history: Mapped[list | None] = mapped_column(JSON, nullable=True)
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    risk: Mapped[str | None] = mapped_column(String(50), nullable=True)
    raw_result: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    human_evaluation: Mapped[str | None] = mapped_column(String(100), nullable=True)
    human_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    availability: Mapped[str | None] = mapped_column(String(120), nullable=True)

    screened_on: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    owner: Mapped["User"] = relationship(back_populates="candidates")
    job: Mapped["Job"] = relationship(back_populates="candidates")


class ScreenedProfile(Base):
    """
    Multitenant screening results table in Supabase.
    Table name and column names must match production exactly.
    """

    __tablename__ = "Screened profile_Multitenent Profile screening"
    __table_args__ = {"extend_existing": True}

    row_id: Mapped[str] = mapped_column("row_id", UUID(as_uuid=False), primary_key=True, default=_uuid)
    client_id: Mapped[str | None] = mapped_column("Client ID", Text, nullable=True, index=True)
    timestamp: Mapped[str | None] = mapped_column("Timestamp", Text, nullable=True)
    job_code: Mapped[str | None] = mapped_column("Job code", Text, nullable=True, index=True)
    candidate_name: Mapped[str | None] = mapped_column("Candidate name", Text, nullable=True)
    applied_role: Mapped[str | None] = mapped_column("Applied role", Text, nullable=True)
    mobile_number: Mapped[str | None] = mapped_column("Mobile number", Text, nullable=True)
    email: Mapped[str | None] = mapped_column("Email", Text, nullable=True)
    current_location: Mapped[str | None] = mapped_column("Current location", Text, nullable=True)
    experience_score: Mapped[str | None] = mapped_column("Experience Score", Text, nullable=True)
    skill_score: Mapped[str | None] = mapped_column("Skill Score", Text, nullable=True)
    stability_score: Mapped[str | None] = mapped_column("Stability Score", Text, nullable=True)
    education_score: Mapped[str | None] = mapped_column("Education score", Text, nullable=True)
    total_score: Mapped[str | None] = mapped_column("Total Score", Text, nullable=True)
    growth_pattern: Mapped[str | None] = mapped_column("Growth Pattern", Text, nullable=True)
    risk_flag: Mapped[str | None] = mapped_column("Risk Flag", Text, nullable=True)
    my_recommendation: Mapped[str | None] = mapped_column("My Recommendation", Text, nullable=True)
    human_evaluation: Mapped[str | None] = mapped_column("human_evaluation", Text, nullable=True)
    summary: Mapped[str | None] = mapped_column("Summary", Text, nullable=True)
    interview_questions: Mapped[str | None] = mapped_column("Interview Questions", Text, nullable=True)
    ai_confident: Mapped[str | None] = mapped_column("AI confident", Text, nullable=True)
    file_path: Mapped[str | None] = mapped_column("file_path", Text, nullable=True)
    resume_url: Mapped[str | None] = mapped_column("Resume URL", Text, nullable=True)
    experience: Mapped[str | None] = mapped_column("Experience", Text, nullable=True)
    education: Mapped[str | None] = mapped_column("Education", Text, nullable=True)
    skill: Mapped[str | None] = mapped_column("Skill", Text, nullable=True)
    strength: Mapped[str | None] = mapped_column("Strength", Text, nullable=True)


class UserSession(Base):
    """One row per successful login (Admin Panel login tracking). All times are SERVER times in UTC.

    The app's tokens are stateless JWTs, so the server only learns about two things by itself: when a login happened, and (through
    POST /api/auth/logout) when someone signed out on purpose. Everything else is derived, never guessed:
      * `ended_at` + end_reason "manual"  -> the person signed out (Completed)
      * no end, and `expires_at` has passed -> the login simply lapsed (Expired); its end time is the token expiry
      * no end, and the token is still valid  -> Active (closing the browser or losing internet is not a logout)
    `last_seen_at` is the last time that token made an API call (updated at most every few minutes). No IP address is stored.
    """

    __tablename__ = "user_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)  # also the `sid` claim inside the token
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    end_reason: Mapped[str | None] = mapped_column(String(20), nullable=True)  # "manual" today
    device: Mapped[str | None] = mapped_column(String(80), nullable=True)  # e.g. "Chrome on Windows"
    browser: Mapped[str | None] = mapped_column(String(40), nullable=True)  # parsed from the User-Agent; NULL when not detected
    os: Mapped[str | None] = mapped_column(String(40), nullable=True)


class Invoice(Base):
    """One invoice per plan purchase. Customer details are copied in so the invoice never changes later."""

    __tablename__ = "invoices"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    number: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    plan_id: Mapped[str] = mapped_column(String(30))
    plan_name: Mapped[str] = mapped_column(String(60))
    months: Mapped[int] = mapped_column(Integer)
    advanced: Mapped[bool] = mapped_column(default=False)
    subtotal: Mapped[int] = mapped_column(Integer)  # whole rupees, before discount
    discount: Mapped[int] = mapped_column(Integer, default=0)
    add_on: Mapped[int] = mapped_column(Integer, default=0)
    total: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    status: Mapped[str] = mapped_column(String(20), default="Paid")
    period_start: Mapped[datetime] = mapped_column(DateTime)
    period_end: Mapped[datetime] = mapped_column(DateTime)
    bill_to: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class AutomationSetting(Base):
    """One saved ON/OFF choice per user per automation agent. A missing row means "never changed", so the agent keeps its default."""

    __tablename__ = "automation_settings"
    __table_args__ = (UniqueConstraint("user_id", "agent_id", name="uq_automation_user_agent"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    agent_id: Mapped[str] = mapped_column(String(40))
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class BlogPost(Base):
    """A blog post written in the Admin Panel (routers/blog.py). Only status "published" is visible to visitors."""

    __tablename__ = "blog_posts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)  # /blog/<slug>
    title: Mapped[str] = mapped_column(String(200))
    excerpt: Mapped[str] = mapped_column(String(300), default="")  # the start of the post, made on every save
    meta_title: Mapped[str] = mapped_column(String(200), default="")  # browser tab, search engines, shared links; empty: the title
    meta_description: Mapped[str] = mapped_column(String(300), default="")  # the same, and the blog page; empty: the excerpt
    content: Mapped[dict] = mapped_column(JSON)  # allowed blocks only, see blog_content.clean
    faqs_title: Mapped[str] = mapped_column(String(200), default="")  # the heading above them; empty: "Frequently Asked Questions"
    faqs: Mapped[list] = mapped_column(JSON, default=list)  # [{question, answer}], shown below the content and given to Google as FAQPage
    cover_image_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    cover_alt: Mapped[str] = mapped_column(String(300), default="")
    read_minutes: Mapped[int] = mapped_column(Integer, default=1)
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)  # draft | published
    published_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)  # first time it was published
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class BlogImage(Base):
    """A picture used in blog posts, already resized by the editor. Never changed after upload, so it can be cached for good."""

    __tablename__ = "blog_images"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    content_type: Mapped[str] = mapped_column(String(20))
    data: Mapped[bytes] = mapped_column(LargeBinary)
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class BlogImageName(Base):
    """The address of a picture in a published post: /images/<name>. Kept up to date by _name_pictures in routers/blog.py."""

    __tablename__ = "blog_image_names"

    name: Mapped[str] = mapped_column(String(120), primary_key=True)  # the label, with -2, -3, ... when another picture has that name
    label: Mapped[str] = mapped_column(String(100))  # the ALT tag it was made from, as an address
    image_id: Mapped[str] = mapped_column(String(36), index=True)
