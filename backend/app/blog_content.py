"""The body of a blog post: a small tree of allowed blocks (the editor's JSON), never HTML.

`clean` rebuilds the tree from what is allowed here and nothing else, so whatever a client sends, the stored post can only hold
text, headings, lists, quotes, tables, dividers, links with a safe address, images uploaded through the Admin Panel, and YouTube, Vimeo or file videos. The website then
draws those blocks with its own components (src/components/blog/BlogContent.jsx); no HTML from a post is ever put on the page.
"""

from __future__ import annotations

import re
import unicodedata
from math import ceil
from urllib.parse import urlsplit

MAX_NODES = 5000
MAX_TEXT = 200_000
MAX_DEPTH = 12
WORDS_PER_MINUTE = 200

_CONTAINERS = {"blockquote", "bulletList", "orderedList", "listItem", "table", "tableRow", "tableCell", "tableHeader"}
# Choices made in the editor (BOXES, LIST_LOOKS and ALIGNS in src/utils/blogContent.js).
_BOXES = {"info", "warn", "none"}
_LIST_LOOKS = {"dots", "ticks", "pros", "cons", "cards", "rows"}
_ALIGNS = {"center", "right", "justify"}  # left is what a text has without one
_LEVELS = (2, 3, 4, 5)  # the post's title is the only H1
_MARKS = {"bold", "italic", "underline", "strike"}
_UUID = re.compile(r"[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")


# What a video is known by (videoFrom in src/utils/blogContent.js). Only this is stored, never a player's HTML; the page builds the address.
_VIDEO_IDS = {
    "youtube": re.compile(r"[A-Za-z0-9_-]{11}"),
    "vimeo": re.compile(r"[0-9]{5,12}(/[0-9a-z]{6,20})?"),
    "file": re.compile(r"(https://[^/?#]+)?/[^?#]*\.(mp4|webm)([?#].*)?", re.IGNORECASE),
}


class ContentError(ValueError):
    """The post body cannot be stored; the message is safe to show."""


def safe_href(value) -> str | None:
    """The link address if it may be stored: http(s), mailto, tel, a page of this site ("/pricing") or a section ("#faq")."""
    if not isinstance(value, str):
        return None
    href = value.strip()
    if not href or len(href) > 2000 or "\\" in href or any(ord(c) < 33 or ord(c) == 127 for c in href):
        return None
    if href.startswith("#") or (href.startswith("/") and not href.startswith("//")):
        return href
    try:
        parts = urlsplit(href)
    except ValueError:
        return None
    if parts.scheme.lower() in ("http", "https"):
        return href if parts.netloc else None
    return href if parts.scheme.lower() in ("mailto", "tel") and parts.path else None


def storable(text: str) -> str:
    """Without the characters a database cannot store: NUL, and half of a broken emoji."""
    return text.replace("\x00", "").encode("utf-8", "ignore").decode("utf-8")


def _choice(name: str, attrs: dict, allowed: set[str]) -> dict:
    value = attrs.get(name)
    return {name: value} if isinstance(value, str) and value in allowed else {}


def _spans(attrs: dict) -> dict:
    return {name: attrs[name] for name in ("colspan", "rowspan") if _size(attrs.get(name)) and 1 < attrs[name] <= 50}


def _attrs(values: dict) -> dict:
    return {"attrs": values} if values else {}


def _size(value) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) and 0 < value <= 10_000 else None


class _Cleaner:
    def __init__(self) -> None:
        self.nodes = 0
        self.chars = 0

    def children(self, node: dict, depth: int) -> list[dict]:
        content = node.get("content") or []
        if not isinstance(content, list):
            raise ContentError("The post content is not in the expected format")
        return [c for c in (self.node(child, depth + 1) for child in content) if c]

    def node(self, node, depth: int) -> dict | None:
        self.nodes += 1
        if self.nodes > MAX_NODES or depth > MAX_DEPTH:
            raise ContentError("This post is too long. Please split it into two posts")
        if not isinstance(node, dict):
            raise ContentError("The post content is not in the expected format")
        kind = node.get("type")
        attrs = node.get("attrs") if isinstance(node.get("attrs"), dict) else {}

        if kind == "text":
            text = node.get("text")
            if not isinstance(text, str) or not text:
                return None
            text = storable(text)
            self.chars += len(text)
            if self.chars > MAX_TEXT:
                raise ContentError("This post is too long. Please split it into two posts")
            marks = self.marks(node.get("marks"))
            return {"type": "text", "text": text, **({"marks": marks} if marks else {})} if text else None
        if kind in ("hardBreak", "horizontalRule"):
            return {"type": kind}
        if kind == "image":
            image_id = attrs.get("imageId")
            if not isinstance(image_id, str) or not _UUID.fullmatch(image_id):
                raise ContentError("One of the images was not uploaded. Remove it and add it again with the Image button")
            alt = attrs.get("alt")
            return {"type": "image", "attrs": {
                "imageId": image_id, "alt": storable(alt).strip()[:300] if isinstance(alt, str) else "",
                "width": _size(attrs.get("width")), "height": _size(attrs.get("height")),
            }}
        if kind == "video":
            provider, video_id, title = attrs.get("provider"), attrs.get("id"), attrs.get("title")
            allowed = _VIDEO_IDS.get(provider) if isinstance(provider, str) else None
            if not allowed or not isinstance(video_id, str) or not allowed.fullmatch(video_id) or (provider == "file" and not safe_href(video_id)):
                raise ContentError("One of the videos cannot be shown. Remove it and add it again with the video button")
            return {"type": "video", "attrs": {
                "provider": provider, "id": video_id, "title": storable(title).strip()[:300] if isinstance(title, str) else "",
                **({"portrait": True} if attrs.get("portrait") is True else {}),
            }}
        if kind == "paragraph":
            return {"type": "paragraph", **_attrs(_choice("box", attrs, _BOXES) | _choice("align", attrs, _ALIGNS)), "content": self.children(node, depth)}
        if kind == "heading":
            level = attrs["level"] if attrs.get("level") in _LEVELS else 2
            return {"type": "heading", "attrs": {"level": int(level), **_choice("align", attrs, _ALIGNS)}, "content": self.children(node, depth)}
        if kind in _CONTAINERS:
            children = self.children(node, depth)
            if not children:
                return None
            clean = {"type": kind, "content": children}
            if kind == "orderedList":
                clean["attrs"] = {"start": _size(attrs.get("start")) or 1}
            elif kind == "bulletList":
                clean |= _attrs(_choice("look", attrs, _LIST_LOOKS))
            elif kind in ("tableCell", "tableHeader"):
                clean |= _attrs(_spans(attrs))
            return clean
        raise ContentError(f"This post contains something the blog does not support ({str(kind)[:40]})")

    @staticmethod
    def marks(marks) -> list[dict]:
        clean = []
        for mark in marks if isinstance(marks, list) else []:
            kind = mark.get("type") if isinstance(mark, dict) else None
            if kind in _MARKS:
                clean.append({"type": kind})
            elif kind == "link":
                attrs = mark.get("attrs") if isinstance(mark.get("attrs"), dict) else {}
                href, rel = safe_href(attrs.get("href")), attrs.get("rel")
                if href:
                    nofollow = isinstance(rel, str) and "nofollow" in rel.split()
                    clean.append({"type": "link", "attrs": {"href": href, **({"rel": "nofollow"} if nofollow else {})}})
        return clean


def clean(doc) -> dict:
    if not isinstance(doc, dict) or doc.get("type") != "doc":
        raise ContentError("The post content is not in the expected format")
    content = _Cleaner().children(doc, 0)
    # The editor keeps an empty line at the end so that you can go on typing; it is not part of the post.
    while content and content[-1]["type"] == "paragraph" and not content[-1]["content"]:
        content.pop()
    return {"type": "doc", "content": content}


def walk(node: dict):
    yield node
    for child in node.get("content") or []:
        yield from walk(child)


def clean_faqs(faqs: list[dict], complete: bool) -> list[dict]:
    """The questions and answers below the post, without empty ones. `complete`: refuse one that misses a half (a draft may have those)."""
    clean = []
    for n, faq in enumerate(faqs, 1):
        question = " ".join(storable(faq["question"]).split())
        answer = re.sub(r"\n{3,}", "\n\n", "\n".join(line.strip() for line in storable(faq["answer"]).splitlines())).strip()
        if complete and bool(question) != bool(answer):
            raise ContentError(f"FAQ {n} has no {'answer' if question else 'question'}. Fill it in, or delete that FAQ")
        if question or answer:
            clean.append({"question": question, "answer": answer})
    return clean


def first_image(doc: dict) -> dict | None:
    return next((n["attrs"] for n in walk(doc) if n.get("type") == "image"), None)


def images(doc: dict | None) -> list[dict]:
    return [n["attrs"] for n in walk(doc or {}) if n.get("type") == "image"]


def image_ids(doc: dict | None) -> set[str]:
    return {image["imageId"] for image in images(doc)}


def plain_text(doc: dict) -> str:
    """The words of the post, blocks separated by a space."""
    parts = []
    for n in walk(doc):
        if n.get("type") == "text":
            parts.append(n["text"])
        elif n.get("type") in ("paragraph", "heading", "hardBreak", "image", "video"):
            parts.append(" ")
    return " ".join("".join(parts).split())


def read_minutes(doc: dict, faqs: list[dict] = ()) -> int:
    """The same count as readMinutes in src/utils/blogContent.js, which the preview shows."""
    words = " ".join([plain_text(doc), *(f"{f['question']} {f['answer']}" for f in faqs)]).split()
    return max(1, ceil(len(words) / WORDS_PER_MINUTE))


def summary(doc: dict, limit: int = 155) -> str:
    """The start of the post, cut at a word, for posts saved without a meta description. Its paragraphs if there are any: the items
    of a list do not read as sentences."""
    text = plain_text({"content": [n for n in doc.get("content") or [] if n.get("type") == "paragraph"]}) or plain_text(doc)
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0].rstrip(" ,.;:-") + "..."


def slugify(text: str) -> str:
    """"Top 10 AI Tools, 2027!" -> "top-10-ai-tools-2027"."""
    plain = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode().lower()
    plain = re.sub(r"['’]", "", plain)
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")[:100].strip("-")
