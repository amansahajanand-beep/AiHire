"""The page source of a blog post: its own title, description, share tags and structured data, in the HTML itself.

The website is a single-page app. An address without an HTML file of its own is answered with dist/app-shell.html, which knows
nothing about the post: "View page source", WhatsApp and LinkedIn would see no title, picture or schema. So `sync` writes
dist/blog/<slug>/index.html for every published post: that shell with the post's own head. nginx already serves such files, like those
of the other pages. It runs when the backend starts (a deploy builds a new dist/ and then restarts the backend) and after every change in the Admin Panel.

It also writes the posts' pictures, to dist/images/<name>, for their address /images/<name>. Such a file has no ending, which sets it
apart from the website's own pictures (dist/images/*.webp); deploy/apply-no-trailing-slash.sh tells nginx that it is a picture.
"""

import json
import logging
import os
import re
import shutil
import tempfile
from collections.abc import Callable
from datetime import datetime
from html import escape
from pathlib import Path

logger = logging.getLogger(__name__)

SITE = "https://hirescop.com"  # as SITE_URL in src/config/site.js
DIST = Path(__file__).resolve().parents[2] / "dist"
MARK = "<!-- Blog post page, written by backend/app/blog_page.py -->"
PICTURES = ".blog-pictures.json"  # in dist/images: {name: picture's id}, the pictures that were written there


def _utc(moment: datetime) -> str:
    return moment.isoformat(timespec="seconds") + "Z"


def image_url(image: dict) -> str:
    return f"{SITE}/images/{image['name']}" if image.get("name") else f"{SITE}/api/blog/images/{image['id']}"


def schema(post: dict, faqs: list[dict]) -> list[dict]:
    """The post's structured data. The page adds Organization and WebSite (src/pages/blog/blogSchema.js). `post`: what visitors get."""
    url = f"{SITE}/blog/{post['slug']}"
    article = {
        "@type": "BlogPosting",
        "headline": post["title"],
        "description": post["description"],
        **({"image": image_url(post["thumbnail"])} if post["thumbnail"] else {}),
        "datePublished": _utc(post["published_at"]),
        "dateModified": _utc(post["updated_at"]),
        "author": {"@type": "Organization", "name": "HireScop Team", "url": SITE},
        "publisher": {"@type": "Organization", "name": "HireScop", "logo": {"@type": "ImageObject", "url": f"{SITE}/Favicon.png"}},
        "mainEntityOfPage": {"@type": "WebPage", "@id": url},
    }
    trail = {
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": n, "name": name, "item": item}
            for n, (name, item) in enumerate([("Home", f"{SITE}/"), ("Blog", f"{SITE}/blog"), (post["title"], url)], 1)
        ],
    }
    questions = {
        "@type": "FAQPage",
        "mainEntity": [{"@type": "Question", "name": f["question"], "acceptedAnswer": {"@type": "Answer", "text": f["answer"]}} for f in faqs],
    }
    return [{"@context": "https://schema.org", **part} for part in (article, trail, *([questions] if faqs else []))]


_LD = re.compile(r'[ \t]*<script type="application/ld\+json"[^>]*>(.*?)</script>\r?\n?', re.DOTALL)


def _ld_script(block: dict) -> str:
    """As HeadJsonLd.jsx writes it, so the page replaces this copy instead of adding a second one."""
    text = json.dumps(block, ensure_ascii=False, indent=2).replace("<", "\\u003c")
    return f'<!-- Structured data ({block["@type"]}) -->\n<script type="application/ld+json" data-page-ld="{block["@type"]}">{text}</script>\n'


def page_html(shell: str, post: dict) -> str:
    url = f"{SITE}/blog/{post['slug']}"
    image = post["thumbnail"]
    tags = {
        "description": post["description"],
        "og:type": "article", "og:url": url, "og:title": post["meta_title"], "og:description": post["description"],
        "twitter:url": url, "twitter:title": post["meta_title"], "twitter:description": post["description"],
    }
    if image:
        tags |= {
            "og:image": image_url(image), "og:image:secure_url": image_url(image), "og:image:type": "image/webp",
            "og:image:width": str(image["width"] or ""), "og:image:height": str(image["height"] or ""), "og:image:alt": image["alt"],
            "twitter:image": image_url(image), "twitter:image:alt": image["alt"],
        }
    site = _LD.search(shell)
    about = [{"@context": "https://schema.org", **part} for part in json.loads(site[1])["@graph"] if part["@type"] in ("Organization", "WebSite")] if site else []

    html = _LD.sub("", shell)
    html = re.sub(r'[ \t]*<meta\s+name="keywords"[^>]*>\r?\n?', "", html)
    html = re.sub(r"<noscript>.*?</noscript>", lambda m: "" if "<h1" in m[0] else m[0], html, flags=re.DOTALL)  # the home page's text
    html = re.sub(r"<title>.*?</title>", lambda _: f'<title>{escape(post["meta_title"])}</title>\n  <link rel="canonical" href="{url}" />', html, count=1, flags=re.DOTALL)
    for name, value in tags.items():
        key = "property" if name.startswith("og:") else "name"
        html = re.sub(rf'(<meta\s+{key}="{re.escape(name)}"\s+content=")[^"]*', lambda m, v=value: m[1] + escape(v), html, count=1)
    return html.replace("</head>", "".join(map(_ld_script, [*about, *post["schema"]])) + MARK + "\n</head>", 1)


def sync(posts: list[dict], pictures: dict[str, str], read_picture: Callable[[str], bytes | None]) -> None:
    """Makes the files match the published posts and their pictures ({name: id}). A problem is logged and never stops a save."""
    try:
        shell_file = DIST / "app-shell.html"
        if not shell_file.is_file():
            return  # no built website here (development, tests)
        shell = shell_file.read_text(encoding="utf-8")
        _sync_pictures(pictures, read_picture)
        for post in posts:
            _write(DIST / "blog" / post["slug"] / "index.html", page_html(shell, post))
        slugs = {post["slug"] for post in posts}
        for file in (DIST / "blog").glob("*/index.html"):
            if file.parent.name not in slugs and _ours(file):
                shutil.rmtree(file.parent)
    except Exception:  # noqa: BLE001
        logger.exception("The blog's page files in %s could not be updated", DIST)


def _sync_pictures(pictures: dict[str, str], read_picture: Callable[[str], bytes | None]) -> None:
    folder = DIST / "images"
    record = folder / PICTURES
    have = json.loads(record.read_text(encoding="utf-8")) if record.is_file() else {}
    for name in have.keys() - pictures.keys():
        (folder / name).unlink(missing_ok=True)
    for name, image_id in pictures.items():
        if have.get(name) != image_id or not (folder / name).is_file():
            if data := read_picture(image_id):
                _replace(folder / name, data)
    if have != pictures:
        _replace(record, json.dumps(pictures, indent=1).encode())


def _ours(file: Path) -> bool:
    return MARK in file.read_text(encoding="utf-8")


def _write(file: Path, html: str) -> None:
    if file.is_file():
        if not _ours(file) or file.read_text(encoding="utf-8") == html:
            return  # a page of the website's own code, or nothing new
    _replace(file, html.encode("utf-8"))


def _replace(file: Path, data: bytes) -> None:
    file.parent.mkdir(parents=True, exist_ok=True)
    handle, temp = tempfile.mkstemp(dir=file.parent)
    with os.fdopen(handle, "wb") as f:
        f.write(data)
    os.chmod(temp, 0o644)  # mkstemp makes it private; nginx runs as another user
    os.replace(temp, file)  # in one step: a visitor never gets half a page
