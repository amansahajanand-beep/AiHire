"""The blog. Posts are written in the Admin Panel (Super Admin only) and read by everyone at /blog.

Public:  GET /api/blog/posts, /api/blog/posts/{slug}, /api/blog/images/{id}, /api/blog/sitemap.xml   (published posts only)
Admin:   /api/admin/blog/...                                                                          (drafts too)

Pictures are kept in the database, not in the resume Space: that one is private and its links expire, while blog pictures must stay
public for good. The editor shrinks them in the browser first, so each is a few hundred KB at most.
Each has two addresses. /api/blog/images/<id> works from the moment of the upload and never gets a different picture, so browsers keep
it for a year. In a published post a picture also has /images/<name>, made from its ALT tag ("Best AI Tools" -> /images/best-ai-tools):
that is the one visitors, Google and shared links get. On the live site it is a file (blog_page.py); the development servers send it here.
"""

import logging
import re
from datetime import datetime, timedelta
from itertools import chain, count
from xml.sax.saxutils import escape

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, defer

from app import blog_content, blog_page
from app.config import get_settings
from app.database import SessionLocal, get_db
from app.deps import require_super_admin
from app.models import BlogImage, BlogImageName, BlogPost
from app.routers.admin import _no_store

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/blog", tags=["Blog"])
admin_router = APIRouter(prefix="/api/admin/blog", tags=["Admin blog"], dependencies=[Depends(require_super_admin), Depends(_no_store)])

MAX_IMAGE_BYTES = 3 * 1024 * 1024
UNUSED_IMAGE_DAYS = 7


Names = dict[tuple[str, str], str]  # (picture's id, label) -> the name in its address, /images/<name>


def _label(post: BlogPost, alt: str) -> str:
    return blog_content.slugify(alt) or blog_content.slugify(post.title) or "picture"


def _labels(post: BlogPost) -> list[tuple[str, str]]:
    """Every picture in the post with the name its ALT tag asks for, the cover first."""
    cover = [(post.cover_image_id, _label(post, post.cover_alt))] if post.cover_image_id else []
    return cover + [(image["imageId"], _label(post, image["alt"])) for image in blog_content.images(post.content)]


def _names(db: Session) -> Names:
    return {(row.image_id, row.label): row.name for row in db.scalars(select(BlogImageName))}


def _post_names(post: BlogPost, names: Names) -> dict[str, str]:
    """{picture's id: name} for the page, which needs one address per picture. A draft has none: its pictures are not public yet."""
    found: dict[str, str] = {}
    for image_id, label in _labels(post) if post.status == "published" else []:
        if (image_id, label) in names:
            found.setdefault(image_id, names[image_id, label])
    return found


def _picture(post: BlogPost, names: Names, image_id: str, alt: str, width: int | None, height: int | None) -> dict:
    name = names.get((image_id, _label(post, alt))) if post.status == "published" else None
    return {"id": image_id, "name": name, "alt": alt or post.title, "width": width, "height": height}


def _card(post: BlogPost, image: BlogImage | None, names: Names) -> dict:
    cover = image and _picture(post, names, image.id, post.cover_alt, image.width, image.height)
    return {
        "slug": post.slug, "title": post.title, "description": post.meta_description or post.excerpt, "cover": cover, "thumbnail": cover or _first_picture(post, names),
        "read_minutes": post.read_minutes, "published_at": post.published_at, "updated_at": post.updated_at,
    }


def _first_picture(post: BlogPost, names: Names) -> dict | None:
    """For a post without a cover: its first picture, on the blog page and in shared links."""
    picture = blog_content.first_image(post.content)
    return picture and _picture(post, names, picture["imageId"], picture["alt"], picture["width"], picture["height"])


def _public(post: BlogPost, image: BlogImage | None, names: Names) -> dict:
    card = _card(post, image, names)
    return {**card, "meta_title": post.meta_title or post.title, "schema": blog_page.schema(card, post.faqs)}


def _admin_row(post: BlogPost, image: BlogImage | None, names: Names) -> dict:
    return {**_card(post, image, names), "id": post.id, "status": post.status, "created_at": post.created_at}


def _admin_post(db: Session, post: BlogPost) -> dict:
    image, names = _image_info(db, post.cover_image_id), _names(db)
    return {
        **_admin_row(post, image, names), "content": post.content, "image_names": _post_names(post, names), "faqs_title": post.faqs_title, "faqs": post.faqs,
        "cover_alt": post.cover_alt, "meta_title": post.meta_title, "meta_description": post.meta_description,
    }


def _posts():
    """Posts with their cover's details, without the parts a list does not need (the body, the picture's bytes)."""
    return (
        select(BlogPost, BlogImage).outerjoin(BlogImage, BlogImage.id == BlogPost.cover_image_id)
        .options(defer(BlogPost.content), defer(BlogImage.data))
    )


def _rows(db: Session, query) -> list:
    rows = db.execute(query).all()
    bare = [post.id for post, image in rows if image is None]
    if bare:  # these need their body after all, for _first_picture: read together, not one by one
        db.scalars(select(BlogPost).where(BlogPost.id.in_(bare))).all()
    return rows


def _image_info(db: Session, image_id: str | None) -> BlogImage | None:
    if not image_id:
        return None
    return db.scalar(select(BlogImage).where(BlogImage.id == image_id).options(defer(BlogImage.data)))


# ── Public ─────────────────────────────────────────────────────────────────────────────────────────

@router.get("/posts")
def list_posts(db: Session = Depends(get_db)):
    rows = _rows(db, _posts().where(BlogPost.status == "published").order_by(BlogPost.published_at.desc(), BlogPost.id))
    names = _names(db)
    return {"items": [_card(post, image, names) for post, image in rows]}


@router.get("/posts/{slug}")
def read_post(slug: str, db: Session = Depends(get_db)):
    post = db.scalar(select(BlogPost).where(BlogPost.slug == slug, BlogPost.status == "published"))
    if post is None:
        raise HTTPException(404, "This blog post does not exist")
    names = _names(db)
    return {
        **_public(post, _image_info(db, post.cover_image_id), names), "content": post.content, "image_names": _post_names(post, names),
        "faqs_title": post.faqs_title, "faqs": post.faqs,
    }


@router.get("/images/{image_id}")
def read_image(image_id: str, request: Request, db: Session = Depends(get_db)):
    """A picture by its id, or by its name: the development servers send /images/<name> here."""
    headers = {"Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"}
    named = db.get(BlogImageName, image_id)
    if named is not None:  # this address may get a different picture later, so browsers ask every time whether it has
        headers |= {"Cache-Control": "no-cache", "ETag": f'"{named.image_id}"'}
        if headers["ETag"] in re.split(r",\s*|W/", request.headers.get("if-none-match", "")):
            return Response(status_code=304, headers=headers)
    image = db.get(BlogImage, named.image_id if named else image_id)
    if image is None:
        raise HTTPException(404, "Image not found")
    return Response(image.data, media_type=image.content_type, headers=headers)


@router.get("/sitemap.xml")
def sitemap(db: Session = Depends(get_db)):
    """The published posts, for search engines (named in public/robots.txt beside the site's own sitemap)."""
    site = get_settings().frontend_url.rstrip("/")
    rows = db.execute(select(BlogPost.slug, BlogPost.updated_at).where(BlogPost.status == "published").order_by(BlogPost.published_at.desc()))
    urls = "".join(f"<url><loc>{escape(f'{site}/blog/{slug}')}</loc><lastmod>{updated:%Y-%m-%d}</lastmod></url>\n" for slug, updated in rows)
    return Response(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n',
        media_type="application/xml",
    )


# ── Admin Panel ────────────────────────────────────────────────────────────────────────────────────

def _name_pictures(db: Session) -> None:
    """Gives every picture in a published post its name, made from its ALT tag. A name stays with its picture as long as that one is
    shown somewhere, also after the ALT tag was changed (the old address may be in a shared link), unless another picture needs it."""
    posts = db.scalars(select(BlogPost).where(BlogPost.status == "published").order_by(BlogPost.published_at, BlogPost.id))
    wanted = dict.fromkeys(pair for post in posts for pair in _labels(post))
    shown = {image_id for image_id, _ in wanted}
    rows = {row.name: row for row in db.scalars(select(BlogImageName))}
    for row in [row for row in rows.values() if row.image_id not in shown]:
        db.delete(rows.pop(row.name))
    db.flush()
    named = {(row.image_id, row.label) for row in rows.values()}
    for image_id, label in wanted:
        if (image_id, label) in named:
            continue
        for name in chain([label], (f"{label}-{n}" for n in count(2))):
            row = rows.get(name)
            if row is None:
                rows[name] = BlogImageName(name=name, label=label, image_id=image_id)
                db.add(rows[name])
                break
            if (row.image_id, row.label) not in wanted:
                row.image_id, row.label = image_id, label
                break
    db.commit()


def sync_pages(db: Session | None = None) -> None:
    """Gives every picture its name, and every published post its own HTML file (blog_page.py). Without `db`: when the backend starts."""
    if db is None:
        with SessionLocal() as own:
            return sync_pages(own)
    try:
        _name_pictures(db)
    except IntegrityError:  # another worker did the same in the same moment
        db.rollback()
        logger.info("The blog pictures were being named by another process")
    names = _names(db)
    rows = _rows(db, _posts().where(BlogPost.status == "published"))
    pictures = dict(db.execute(select(BlogImageName.name, BlogImageName.image_id)).all())
    return blog_page.sync([_public(post, image, names) for post, image in rows], pictures, lambda image_id: db.scalar(select(BlogImage.data).where(BlogImage.id == image_id)))


class FaqIn(BaseModel):
    question: str = Field(default="", max_length=300)
    answer: str = Field(default="", max_length=5000)


class PostIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    slug: str = Field(default="", max_length=200)  # empty: made from the title
    meta_title: str = Field(default="", max_length=200)  # empty: visitors get the title
    meta_description: str = Field(default="", max_length=300)  # empty: visitors get the start of the post
    content: dict
    faqs_title: str = Field(default="", max_length=200)  # empty: "Frequently Asked Questions"
    faqs: list[FaqIn] = Field(default_factory=list, max_length=50)
    cover_image_id: str | None = Field(default=None, max_length=36)
    cover_alt: str = Field(default="", max_length=300)
    status: str = Field(default="draft", pattern="^(draft|published)$")

    @field_validator("title", "meta_title", "meta_description", "faqs_title", "cover_alt", mode="before")
    @classmethod
    def _one_line(cls, value):
        return " ".join(blog_content.storable(value).split()) if isinstance(value, str) else value


def _taken(db: Session, slug: str, post_id: str | None) -> bool:
    return bool(db.scalar(select(BlogPost.id).where(BlogPost.slug == slug, BlogPost.id != (post_id or ""))))


def _pick_slug(db: Session, body: PostIn, post_id: str | None) -> str:
    if body.slug.strip():
        slug = blog_content.slugify(body.slug)
        if not slug:
            raise HTTPException(422, "The URL slug can only use letters, numbers and dashes")
        if _taken(db, slug, post_id):
            raise HTTPException(409, f'Another post already uses the URL slug "{slug}". Please choose a different one')
        return slug
    base = blog_content.slugify(body.title) or "post"
    slug, n = base, 2
    while _taken(db, slug, post_id):
        slug, n = f"{base}-{n}", n + 1
    return slug


def _save(db: Session, post: BlogPost, body: PostIn) -> dict:
    publish = body.status == "published"
    try:
        content = blog_content.clean(body.content)
        faqs = blog_content.clean_faqs([faq.model_dump() for faq in body.faqs], complete=publish)
    except blog_content.ContentError as exc:
        raise HTTPException(422, str(exc)) from exc
    if publish and not blog_content.plain_text(content):
        raise HTTPException(422, "Write some text before publishing this post")

    used = blog_content.image_ids(content) | ({body.cover_image_id} if body.cover_image_id else set())
    if used and db.scalar(select(func.count()).select_from(BlogImage).where(BlogImage.id.in_(used))) != len(used):
        raise HTTPException(422, "One of the images is no longer on the server. Remove it and add it again")

    now = datetime.utcnow()
    post.slug = _pick_slug(db, body, post.id)
    post.title = body.title
    post.excerpt = blog_content.summary(content)
    post.meta_title = body.meta_title
    post.meta_description = body.meta_description
    post.content = content
    post.faqs_title = body.faqs_title
    post.faqs = faqs
    post.cover_image_id = body.cover_image_id or None
    post.cover_alt = body.cover_alt
    post.read_minutes = blog_content.read_minutes(content, faqs)
    post.status = body.status
    post.updated_at = now
    if publish and post.published_at is None:
        post.published_at = now  # kept when a post is taken offline and published again
    db.add(post)
    try:
        db.commit()
    except IntegrityError as exc:  # someone saved the same address in the same moment
        db.rollback()
        raise HTTPException(409, "Another post already uses this URL slug. Please choose a different one") from exc
    _remove_unused_images(db)
    sync_pages(db)
    return _admin_post(db, post)


def _remove_unused_images(db: Session, candidates: set[str] | None = None) -> None:
    """Deletes pictures no post uses: the given ones at once (their post was deleted), and any others once they are a week old
    (a newer one may belong to a post that is still being written and has not been saved)."""
    used: set[str] = set()
    for content, cover in db.execute(select(BlogPost.content, BlogPost.cover_image_id)):
        used |= blog_content.image_ids(content) | ({cover} if cover else set())
    old = set(db.scalars(select(BlogImage.id).where(BlogImage.created_at < datetime.utcnow() - timedelta(days=UNUSED_IMAGE_DAYS))))
    unused = (old | (candidates or set())) - used
    if unused:
        db.execute(delete(BlogImage).where(BlogImage.id.in_(unused)))
        db.commit()


def _get(db: Session, post_id: str) -> BlogPost:
    post = db.get(BlogPost, post_id)
    if post is None:
        raise HTTPException(404, "This blog post does not exist any more")
    return post


@admin_router.get("/posts")
def admin_list(db: Session = Depends(get_db)):
    rows = _rows(db, _posts().order_by(BlogPost.updated_at.desc(), BlogPost.id))
    names = _names(db)
    return {"items": [_admin_row(post, image, names) for post, image in rows]}


@admin_router.post("/posts", status_code=201)
def create_post(body: PostIn, db: Session = Depends(get_db)):
    return _save(db, BlogPost(), body)


@admin_router.get("/posts/{post_id}")
def admin_read(post_id: str, db: Session = Depends(get_db)):
    return _admin_post(db, _get(db, post_id))


@admin_router.put("/posts/{post_id}")
def update_post(post_id: str, body: PostIn, db: Session = Depends(get_db)):
    return _save(db, _get(db, post_id), body)


@admin_router.delete("/posts/{post_id}", status_code=204)
def delete_post(post_id: str, db: Session = Depends(get_db)):
    post = _get(db, post_id)
    images = blog_content.image_ids(post.content) | ({post.cover_image_id} if post.cover_image_id else set())
    db.delete(post)
    db.commit()
    _remove_unused_images(db, images)
    sync_pages(db)


def _image_type(data: bytes) -> str | None:
    """What the file really is, read from its first bytes: its name and declared type can say anything."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


@admin_router.post("/images", status_code=201)
def upload_image(
    file: UploadFile = File(...), width: int = Form(ge=1, le=10_000), height: int = Form(ge=1, le=10_000), db: Session = Depends(get_db),
):
    data = file.file.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "This image is too large. Please use one under 3 MB")
    content_type = _image_type(data)
    if content_type is None:
        raise HTTPException(415, "Please use a JPG, PNG or WebP image")
    image = BlogImage(content_type=content_type, data=data, width=width, height=height)
    db.add(image)
    db.commit()
    return {"id": image.id, "width": width, "height": height}
