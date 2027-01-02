"""The blog: who can write, what a post may contain, and what visitors can see. Real logins; only the database is swapped."""

import json
import re
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, inspect, select, text as sql
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import blog_content, blog_page, server
from app.auth import create_access_token
from app.database import Base, get_db
from app.models import BlogImage, User
from app.routers import blog as router
from app.server import app

WEBP = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"\x00" * 40
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 40
ADMIN = "/api/admin/blog"


@pytest.fixture(autouse=True)
def dist(tmp_path, monkeypatch):
    """The built website: never the real one, because every save writes page files into it."""
    monkeypatch.setattr(blog_page, "DIST", tmp_path)
    return tmp_path


@pytest.fixture()
def env():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    with Session() as db:
        for key, admin in (("admin", True), ("plain", False)):
            db.add(User(id=key, client_id=key, name=key, email=f"{key}@example.com", hashed_password="x", email_verified=True, is_super_admin=admin))
        db.commit()

    def _db():
        with Session() as s:
            yield s

    app.dependency_overrides[get_db] = _db
    client = TestClient(app)
    yield client, {"Authorization": f"Bearer {create_access_token('admin')}"}, Session
    app.dependency_overrides.clear()


def text(value, *marks):
    return {"type": "text", "text": value, **({"marks": list(marks)} if marks else {})}


def para(*children):
    return {"type": "paragraph", "content": list(children)}


def doc(*blocks):
    return {"type": "doc", "content": list(blocks)}


def image(image_id, **attrs):
    return {"type": "image", "attrs": {"imageId": image_id, **attrs}}


def upload(client, h, data=WEBP, name="a.webp", kind="image/webp"):
    return client.post(f"{ADMIN}/images", headers=h, files={"file": (name, data, kind)}, data={"width": "1600", "height": "900"})


def create(client, h, **body):
    return client.post(f"{ADMIN}/posts", headers=h, json={"title": "How to hire faster", "content": doc(para(text("Hello world"))), "status": "published", **body})


def test_only_a_super_admin_can_write(env):
    client, _, _ = env
    plain = {"Authorization": f"Bearer {create_access_token('plain')}"}
    for method, url in (("get", "/posts"), ("get", "/posts/x"), ("post", "/posts"), ("put", "/posts/x"), ("delete", "/posts/x"), ("post", "/images")):
        assert getattr(client, method)(ADMIN + url).status_code == 401
        assert getattr(client, method)(ADMIN + url, headers=plain).status_code == 403


def test_published_post_with_text_and_images_is_public(env):
    client, h, _ = env
    cover, inside = upload(client, h).json()["id"], upload(client, h, PNG, "b.png", "image/png").json()["id"]
    body = doc({"type": "heading", "attrs": {"level": 2}, "content": [text("Start here")]},
               para(text("Read "), text("this", {"type": "bold"}), text(" page", {"type": "link", "attrs": {"href": "/pricing"}})),
               image(inside, alt="A chart", width=1600, height=900), para())
    made = create(client, h, content=body, cover_image_id=cover, cover_alt="Team")
    assert made.status_code == 201, made.text
    assert made.json()["slug"] == "how-to-hire-faster"

    [card] = client.get("/api/blog/posts").json()["items"]
    assert card["title"] == "How to hire faster" and card["description"] == "Read this page" and card["read_minutes"] == 1
    assert card["cover"] == {"id": cover, "name": "team", "alt": "Team", "width": 1600, "height": 900}
    assert "content" not in card and "id" not in card

    post = client.get("/api/blog/posts/how-to-hire-faster").json()
    assert post["content"] == {"type": "doc", "content": body["content"][:3]}  # as written, without the editor's empty last line
    assert post["image_names"] == {cover: "team", inside: "a-chart"}
    shown = client.get(f"/api/blog/images/{inside}")
    assert shown.content == PNG and shown.headers["content-type"] == "image/png"
    assert "immutable" in shown.headers["cache-control"] and shown.headers["x-content-type-options"] == "nosniff"
    assert "/blog/how-to-hire-faster</loc>" in client.get("/api/blog/sitemap.xml").text


def test_drafts_are_hidden_until_published_and_can_be_taken_offline(env):
    client, h, _ = env
    draft = create(client, h, status="draft", content=doc()).json()
    assert draft["published_at"] is None
    url = f"{ADMIN}/posts/{draft['id']}"

    def visible():
        return (len(client.get("/api/blog/posts").json()["items"]), client.get(f"/api/blog/posts/{draft['slug']}").status_code, draft["slug"] in client.get("/api/blog/sitemap.xml").text)

    assert visible() == (0, 404, False)
    body = {"title": draft["title"], "slug": draft["slug"], "content": doc(para(text("Now with words")))}
    first = client.put(url, headers=h, json={**body, "status": "published"}).json()
    assert visible() == (1, 200, True)
    client.put(url, headers=h, json={**body, "status": "draft"})
    assert visible() == (0, 404, False)
    assert client.put(url, headers=h, json={**body, "status": "published"}).json()["published_at"] == first["published_at"]
    assert client.delete(url, headers=h).status_code == 204
    assert client.get(url, headers=h).status_code == 404


def test_meta_title_and_description(env):
    client, h, _ = env
    own = create(client, h, meta_title="  Hire faster |\n HireScop ", meta_description="What Google shows").json()
    assert (own["meta_title"], own["meta_description"]) == ("Hire faster | HireScop", "What Google shows")
    seen = client.get(f"/api/blog/posts/{own['slug']}").json()
    assert (seen["title"], seen["meta_title"], seen["description"]) == ("How to hire faster", "Hire faster | HireScop", "What Google shows")
    assert client.get("/api/blog/posts").json()["items"][0]["description"] == "What Google shows"  # the blog page shows it too

    # Left empty: visitors get the title and the start of the post, and the editor still shows the fields as empty.
    bare = create(client, h).json()
    assert (bare["meta_title"], bare["meta_description"]) == ("", "")
    seen = client.get(f"/api/blog/posts/{bare['slug']}").json()
    assert (seen["meta_title"], seen["description"]) == ("How to hire faster", "Hello world")
    client.put(f"{ADMIN}/posts/{bare['id']}", headers=h, json={"title": "How to hire faster", "content": doc(para(text("New start"))), "status": "published"})
    assert client.get(f"/api/blog/posts/{bare['slug']}").json()["description"] == "New start"  # follows the text

    assert create(client, h, meta_title="x" * 201).status_code == 422
    assert create(client, h, meta_description="x" * 301).status_code == 422


def test_new_columns_are_added_to_an_older_blog_table(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    with engine.begin() as conn:
        conn.execute(sql("CREATE TABLE blog_posts (id VARCHAR(36) PRIMARY KEY, title VARCHAR(200))"))
        conn.execute(sql("INSERT INTO blog_posts VALUES ('1', 'Kept')"))
    monkeypatch.setattr(server, "get_engine", lambda: engine)
    server._ensure_blog_columns()
    server._ensure_blog_columns()  # a second start changes nothing
    assert [c["name"] for c in inspect(engine).get_columns("blog_posts")] == ["id", "title", "meta_title", "meta_description", "faqs", "faqs_title"]
    with engine.connect() as conn:
        assert conn.execute(sql("SELECT * FROM blog_posts")).one() == ("1", "Kept", "", "", "[]", "")


def test_an_empty_post_cannot_be_published(env):
    client, h, _ = env
    assert create(client, h, content=doc(para())).status_code == 422
    assert create(client, h, title="   ").status_code == 422


def test_web_addresses(env):
    client, h, _ = env
    first = create(client, h).json()
    assert create(client, h).json()["slug"] == "how-to-hire-faster-2"  # made from the title: a free one is found
    clash = create(client, h, slug="How to HIRE faster")
    assert clash.status_code == 409 and "how-to-hire-faster" in clash.json()["detail"]
    assert create(client, h, slug="!!!").status_code == 422
    assert create(client, h, title="採用のヒント").json()["slug"] == "post"
    assert create(client, h, title="Don’t wait: Café & 10 Tips?").json()["slug"] == "dont-wait-cafe-10-tips"
    same = client.put(f"{ADMIN}/posts/{first['id']}", headers=h, json={"title": "New title", "slug": first["slug"], "content": doc(para(text("x")))})
    assert same.status_code == 200 and same.json()["slug"] == first["slug"]


@pytest.mark.parametrize("href", ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "java\nscript:alert(1)", "data:text/html,x", "//evil.example", "/\\evil.example", "vbscript:x", "https://", "", 5, None])
def test_unsafe_links_become_plain_text(href):
    out = blog_content.clean(doc(para(text("go", {"type": "link", "attrs": {"href": href}}))))
    assert out == doc(para(text("go")))


@pytest.mark.parametrize("href", ["https://example.com/a?b=c#d", "http://example.com", "mailto:hi@example.com", "tel:+911234567890", "/pricing", "#faq"])
def test_safe_links_are_kept(href):
    assert blog_content.clean(doc(para(text("go", {"type": "link", "attrs": {"href": href}}))))["content"][0]["content"][0]["marks"] == [{"type": "link", "attrs": {"href": href}}]


def test_links_are_nofollow_only_when_chosen():
    def stored(rel):
        [mark] = blog_content.clean(doc(para(text("go", {"type": "link", "attrs": {"href": "/a", "rel": rel}}))))["content"][0]["content"][0]["marks"]
        return mark["attrs"]

    assert stored("nofollow") == stored("noopener noreferrer nofollow") == {"href": "/a", "rel": "nofollow"}
    assert stored(None) == stored("noopener noreferrer") == stored(["nofollow"]) == {"href": "/a"}


def test_heading_sizes_and_alignment():
    def stored(kind, **attrs):
        return blog_content.clean(doc({"type": kind, "attrs": attrs, "content": [text("x")]}))["content"][0].get("attrs")

    assert [stored("heading", level=n)["level"] for n in (1, 2, 3, 4, 5, 6, "4", None, [3])] == [2, 2, 3, 4, 5, 2, 2, 2, 2]
    assert stored("heading", level=4, align="center") == {"level": 4, "align": "center"}
    assert [stored("paragraph", align=a) for a in ("right", "justify", "left", "x;color:red", ["center"])] == [{"align": "right"}, {"align": "justify"}, None, None, None]
    assert stored("paragraph", align="center", box="info") == {"box": "info", "align": "center"}


def test_only_known_parts_are_stored():
    out = blog_content.clean(doc({**para({**text("a\x00b\ud800", {"type": "bold", "attrs": {"onclick": "x"}}, {"type": "evil"}), "html": "<script>"}), "attrs": {"style": "x"}},
                                 {"type": "heading", "attrs": {"level": 1}, "content": [text("T")]}, {"type": "bulletList", "content": []}))
    assert out == doc(para(text("ab", {"type": "bold"})), {"type": "heading", "attrs": {"level": 2}, "content": [text("T")]})
    deep = para(text("x"))
    for _ in range(50):
        deep = {"type": "blockquote", "content": [deep]}
    for bad in ({"type": "html"}, None, [], doc({"type": "script"}), doc("x"), doc(deep), doc(para(text("x" * 200_001))), doc(*[para()] * 5001), {"type": "doc", "content": "x"}):
        with pytest.raises(blog_content.ContentError):
            blog_content.clean(bad)


def test_tables_and_chosen_designs_are_stored():
    def cell(kind, value, **attrs):
        return {"type": kind, "attrs": attrs, "content": [para(text(value))] if value else [{"type": "paragraph"}]}

    def row(*cells):
        return {"type": "tableRow", "content": list(cells)}

    table = {"type": "table", "content": [row(cell("tableHeader", "Tool", colspan=2, rowspan=1, colwidth=[90])), row(cell("tableCell", "HireScop"), cell("tableCell", ""))]}
    items = [{"type": "listItem", "content": [para(text("Fast"))]}]
    stored = blog_content.clean(doc(
        table, {**para(text("Good to know")), "attrs": {"box": "info", "class": "x"}}, {**para(text("Plain")), "attrs": {"box": "<b>"}},
        {"type": "bulletList", "attrs": {"look": "pros"}, "content": items}, {"type": "bulletList", "attrs": {"look": ["pros"]}, "content": items},
    ))["content"]
    head, body = stored[0]["content"]
    assert head["content"] == [{"type": "tableHeader", "content": [para(text("Tool"))], "attrs": {"colspan": 2}}]
    assert body["content"][1] == {"type": "tableCell", "content": [para()]}  # an empty cell keeps its place
    assert [b.get("attrs") for b in stored[1:]] == [{"box": "info"}, None, {"look": "pros"}, None]
    assert blog_content.plain_text({"content": stored[:1]}) == "Tool HireScop"


@pytest.mark.parametrize("provider, video_id", [
    ("youtube", "M7lc1UVf-VE"), ("vimeo", "76979871"), ("vimeo", "76979871/abc123def4"), ("file", "https://cdn.example.com/a%20b.mp4"), ("file", "/ai-resume-screening.mp4"),
])
def test_videos_are_stored_by_what_they_are(provider, video_id):
    sent = {"type": "video", "attrs": {"provider": provider, "id": video_id, "title": " Demo ", "portrait": True, "html": "<iframe>"}}
    assert blog_content.clean(doc(sent))["content"] == [{"type": "video", "attrs": {"provider": provider, "id": video_id, "title": "Demo", "portrait": True}}]


@pytest.mark.parametrize("provider, video_id", [
    ("youtube", "short"), ("youtube", 'M7lc1UVf-VE"onload='), ("youtube", None), ("vimeo", "76979871?x=1"), ("other", "M7lc1UVf-VE"), (["youtube"], "M7lc1UVf-VE"),
    ("file", "http://example.com/a.mp4"), ("file", "//evil.example/a.mp4"), ("file", "javascript:alert(1)//.mp4"), ("file", "https://example.com/page"), ("file", "/a b.mp4"),
])
def test_other_videos_are_refused(provider, video_id):
    with pytest.raises(blog_content.ContentError):
        blog_content.clean(doc({"type": "video", "attrs": {"provider": provider, "id": video_id}}))


def test_images_must_be_real_uploads(env):
    client, h, _ = env
    assert upload(client, h, b"<svg onload=alert(1)>", "a.png", "image/png").status_code == 415
    assert upload(client, h, WEBP + b"0" * (3 * 1024 * 1024)).status_code == 413
    gone = "00000000-0000-0000-0000-000000000000"
    for bad in ("https://evil.example/a.png", "../x", None, gone):
        assert create(client, h, content=doc(para(text("x")), image(bad))).status_code == 422
    assert create(client, h, cover_image_id=gone).status_code == 422
    assert client.get(f"/api/blog/images/{gone}").status_code == 404


def test_images_are_removed_with_their_post_but_never_while_in_use(env):
    client, h, Session = env
    shared, own, unsaved, forgotten = (upload(client, h).json()["id"] for _ in range(4))
    a = create(client, h, content=doc(para(text("x")), image(shared), image(own))).json()
    create(client, h, cover_image_id=shared)
    with Session() as db:  # uploaded a month ago and never used
        db.get(BlogImage, forgotten).created_at = datetime.utcnow() - timedelta(days=30)
        db.get(BlogImage, shared).created_at = datetime.utcnow() - timedelta(days=30)
        db.commit()
    client.delete(f"{ADMIN}/posts/{a['id']}", headers=h)
    with Session() as db:
        assert set(db.scalars(select(BlogImage.id))) == {shared, unsaved}


def test_summary_and_read_time():
    long = doc({"type": "heading", "attrs": {"level": 2}, "content": [text("Title")]}, para(text("word " * 450)))
    assert blog_content.read_minutes(long) == 3
    short = blog_content.summary(long)
    assert short.startswith("word word") and short.endswith("word...") and len(short) <= 158
    items = {"type": "bulletList", "content": [{"type": "listItem", "content": [para(text("Item"))]}]}
    assert blog_content.summary(doc(para(text("One.")), items, para(text("Two.")))) == "One. Two."
    assert blog_content.summary(doc(items)) == "Item"


def test_faqs_are_stored_shown_and_given_to_google(env):
    client, h, _ = env
    faqs = [{"question": "  Is it\n free? ", "answer": "Yes.\r\n\r\n\r\n\r\nThe free plan  \nneeds no card. "}, {"question": " ", "answer": ""}]
    made = create(client, h, faqs=faqs).json()
    clean = [{"question": "Is it free?", "answer": "Yes.\n\nThe free plan\nneeds no card."}]
    assert made["faqs"] == clean
    post = client.get(f"/api/blog/posts/{made['slug']}").json()
    assert post["faqs"] == clean
    assert post["schema"][2]["mainEntity"] == [{"@type": "Question", "name": "Is it free?", "acceptedAnswer": {"@type": "Answer", "text": clean[0]["answer"]}}]

    half = [*clean, {"question": "And then?", "answer": ""}]
    refused = create(client, h, faqs=half)
    assert refused.status_code == 422 and refused.json()["detail"].startswith("FAQ 2 has no answer")
    assert create(client, h, faqs=[{"answer": "Only this"}]).json()["detail"].startswith("FAQ 1 has no question")
    assert create(client, h, faqs=half, status="draft").json()["faqs"] == half  # unfinished work is kept
    assert create(client, h, faqs=clean * 51).status_code == 422


def test_schema_is_only_what_a_blog_post_needs(env):
    client, h, _ = env
    slug = create(client, h, meta_description="In short").json()["slug"]
    article, trail = client.get(f"/api/blog/posts/{slug}").json()["schema"]  # no FAQPage without questions
    assert (article["@type"], article["headline"], article["description"]) == ("BlogPosting", "How to hire faster", "In short")
    assert "image" not in article and re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", article["datePublished"])
    assert (trail["@type"], [i["item"] for i in trail["itemListElement"]]) == ("BreadcrumbList", ["https://hirescop.com/", "https://hirescop.com/blog", f"https://hirescop.com/blog/{slug}"])


def test_a_post_without_a_cover_is_shown_with_its_first_picture(env):
    client, h, _ = env
    one, two = upload(client, h).json()["id"], upload(client, h).json()["id"]
    body = doc(para(text("x")), image(one, alt="A chart", width=800, height=600), image(two, alt="Other", width=9, height=9))
    slug = create(client, h, content=body).json()["slug"]
    create(client, h, title="Covered", content=body, cover_image_id=two)
    create(client, h, title="Words only")
    cards = {c["title"]: c for c in client.get("/api/blog/posts").json()["items"]}
    assert cards["How to hire faster"]["thumbnail"] == {"id": one, "name": "a-chart", "alt": "A chart", "width": 800, "height": 600} and cards["How to hire faster"]["cover"] is None
    assert cards["Covered"]["thumbnail"] == {"id": two, "name": "covered", "alt": "Covered", "width": 1600, "height": 900}  # no ALT tag given: the title
    assert cards["Words only"]["thumbnail"] is None
    assert client.get(f"/api/blog/posts/{slug}").json()["schema"][0]["image"] == "https://hirescop.com/images/a-chart"


SHELL = """<!doctype html>
<html><head>
  <title>Home</title>
  <meta name="description" content="Home words" />
  <meta name="keywords" content="a, b" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Home" />
  <meta property="og:image" content="https://hirescop.com/home.webp" />
  <meta name="twitter:description" content="Home words" />
  <script type="application/ld+json">{"@context": "https://schema.org", "@graph": [{"@type": "Organization", "name": "HireScop"}, {"@type": "WebSite", "name": "HireScop"}, {"@type": "SoftwareApplication", "name": "HireScop"}]}</script>
  <noscript><link rel="stylesheet" href="/f.css"></noscript>
</head><body><div id="root"></div><noscript><h1>Home</h1></noscript><script type="module" src="/a.js"></script></body></html>
"""


def test_page_source_of_a_post_has_its_own_head(env, dist):
    client, h, _ = env
    (dist / "app-shell.html").write_text(SHELL, encoding="utf-8")
    cover = upload(client, h).json()["id"]
    picture = dist / "images/hiring-team-at-work"
    title = 'Hire "fast" & </script><b>'
    made = create(client, h, title=title, slug="hire", meta_description="How <we> hire", cover_image_id=cover, cover_alt="Hiring team, at work!", faqs=[{"question": "Why?", "answer": "</script><script>alert(1)"}]).json()
    html = (dist / "blog/hire/index.html").read_text(encoding="utf-8")
    assert "<title>Hire &quot;fast&quot; &amp; &lt;/script&gt;&lt;b&gt;</title>" in html
    assert '<link rel="canonical" href="https://hirescop.com/blog/hire" />' in html
    for tag in ('<meta name="description" content="How &lt;we&gt; hire" />', '<meta name="twitter:description" content="How &lt;we&gt; hire" />', '<meta property="og:type" content="article" />',
                '<meta property="og:image" content="https://hirescop.com/images/hiring-team-at-work" />'):
        assert tag in html
    assert picture.read_bytes() == WEBP
    assert "Home words" not in html and "keywords" not in html and "<h1>" not in html and "/f.css" in html and 'src="/a.js"' in html
    head = html[:html.index("</head>")]
    blocks = [json.loads(b) for b in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', head, re.DOTALL)]
    assert [b["@type"] for b in blocks] == ["Organization", "WebSite", "BlogPosting", "BreadcrumbList", "FAQPage"]
    assert blocks[2:] == client.get("/api/blog/posts/hire").json()["schema"] and blocks[2]["headline"] == title and html.count("<script") == 6

    # The file follows the post: a new address, taken offline, published again, deleted.
    url = f"{ADMIN}/posts/{made['id']}"
    body = {"title": "Hire", "slug": "hire-2", "content": doc(para(text("x")))}
    files = lambda: sorted(p.parent.name for p in dist.glob("blog/*/index.html"))  # noqa: E731
    client.put(url, headers=h, json={**body, "status": "published"})
    assert files() == ["hire-2"] and not (dist / "blog/hire").exists() and not picture.exists()
    client.put(url, headers=h, json={**body, "status": "draft"})
    assert files() == []
    client.put(url, headers=h, json={**body, "status": "published"})
    assert files() == ["hire-2"]
    client.delete(url, headers=h)
    assert files() == []


def test_the_address_of_a_picture_is_made_from_its_alt_tag(env, dist):
    client, h, Session = env
    (dist / "app-shell.html").write_text(SHELL, encoding="utf-8")
    (dist / "images").mkdir()
    (dist / "images/team.webp").write_bytes(b"the website's own")
    files = lambda: {p.name: p.read_bytes() for p in (dist / "images").iterdir() if p.name != blog_page.PICTURES}  # noqa: E731
    shown = lambda name: client.get(f"/api/blog/images/{name}")  # noqa: E731
    first, second, third = (upload(client, h, WEBP + bytes([n])).json()["id"] for n in (1, 2, 3))
    words = para(text("x"))

    # A draft is not public, so its pictures have no such address yet.
    draft = create(client, h, title="One", cover_image_id=first, cover_alt="Team", status="draft").json()
    assert draft["cover"]["name"] is None and draft["image_names"] == {} and shown("team").status_code == 404 and files() == {"team.webp": b"the website's own"}

    one = {"title": "One", "slug": "one", "content": doc(words), "cover_image_id": first, "cover_alt": "Team", "status": "published"}
    url = f"{ADMIN}/posts/{draft['id']}"
    assert client.put(url, headers=h, json=one).json()["cover"]["name"] == "team"
    answer = shown("team")
    assert answer.content == WEBP + b"\x01" and answer.headers["content-type"] == "image/webp" and answer.headers["cache-control"] == "no-cache"
    assert client.get("/api/blog/images/team", headers={"If-None-Match": answer.headers["etag"]}).status_code == 304

    # Two pictures with the same ALT tag: the second gets a number, and both keep their name when something else is saved.
    two = create(client, h, title="Two", content=doc(words, image(second, alt="Team"), image(third, alt=""))).json()
    assert two["image_names"] == {second: "team-2", third: "two"} and client.get("/api/blog/posts/one").json()["image_names"] == {first: "team"}
    assert files() == {"team.webp": b"the website's own", "team": WEBP + b"\x01", "team-2": WEBP + b"\x02", "two": WEBP + b"\x03"}

    # Another ALT tag: a new address, and the old one (in links that were shared) still shows the picture.
    assert client.put(url, headers=h, json={**one, "cover_alt": "Our Office"}).json()["cover"]["name"] == "our-office"
    assert shown("our-office").content == shown("team").content == WEBP + b"\x01"

    # Another picture with the same ALT tag takes over the address, and browsers see that it changed.
    client.delete(f"{ADMIN}/posts/{two['id']}", headers=h)
    fourth = upload(client, h, WEBP + b"\x04").json()["id"]
    assert client.put(url, headers=h, json={**one, "cover_image_id": fourth}).json()["cover"]["name"] == "team"
    assert client.get("/api/blog/images/team", headers={"If-None-Match": answer.headers["etag"]}).content == WEBP + b"\x04"
    assert files() == {"team.webp": b"the website's own", "team": WEBP + b"\x04"}

    # An address that is only kept for old links goes to a picture that needs it.
    client.put(url, headers=h, json={**one, "cover_image_id": fourth, "cover_alt": "Our Office"})
    assert create(client, h, title="Three", cover_image_id=upload(client, h, WEBP + b"\x05").json()["id"], cover_alt="Team").json()["cover"]["name"] == "team"
    assert shown("team").content == WEBP + b"\x05" and shown("our-office").content == WEBP + b"\x04"

    with Session() as db:  # after a deploy: a new website folder, filled when the backend starts
        for file in (dist / "images").iterdir():
            file.unlink()
        router.sync_pages(db)
    assert files() == {"team": WEBP + b"\x05", "our-office": WEBP + b"\x04"}


def test_page_files_leave_the_websites_own_pages_alone_and_never_stop_a_save(env, dist, monkeypatch):
    client, h, _ = env
    own = dist / "blog/a-coded-page/index.html"
    own.parent.mkdir(parents=True)
    own.write_text("<html>coded page</html>", encoding="utf-8")
    assert create(client, h).status_code == 201  # no app-shell.html: no built website, nothing to write
    assert [p.name for p in (dist / "blog").iterdir()] == [own.parent.name]
    (dist / "app-shell.html").write_text(SHELL, encoding="utf-8")
    create(client, h)
    assert own.read_text(encoding="utf-8") == "<html>coded page</html>" and (dist / "blog/how-to-hire-faster-2/index.html").is_file()
    monkeypatch.setattr(blog_page, "_write", lambda *_: (_ for _ in ()).throw(PermissionError("read-only")))
    assert create(client, h).status_code == 201


def test_the_faqs_can_have_their_own_title(env):
    client, h, _ = env
    faqs = [{"question": "Free?", "answer": "Yes."}]
    made = create(client, h, faqs=faqs, faqs_title="  Questions \n recruiters ask ").json()
    assert made["faqs_title"] == "Questions recruiters ask"
    assert client.get(f"/api/blog/posts/{made['slug']}").json()["faqs_title"] == "Questions recruiters ask"
    assert create(client, h, title="No title of their own", faqs=faqs).json()["faqs_title"] == ""
    assert create(client, h, faqs_title="x" * 201).status_code == 422


def test_words_of_faqs_count_as_reading_time():
    assert blog_content.read_minutes(doc(para(text("word " * 200)))) == 1
    assert blog_content.read_minutes(doc(para(text("word " * 200))), [{"question": "One", "answer": "two"}]) == 2
