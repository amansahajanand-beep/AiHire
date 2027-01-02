#!/usr/bin/env bash
# Run ON THE SERVER as root (sudo bash apply-no-trailing-slash.sh). Gives every page one address, without a slash at the end:
#   https://hirescop.com/pricing    ->  200
#   https://hirescop.com/pricing/   ->  301  https://hirescop.com/pricing
#
# Why it is needed: the build writes dist/pricing/index.html, and `try_files $uri $uri/ ...` makes nginx answer /pricing with a
# 301 to /pricing/. The page's own canonical tag and the sitemap say /pricing, so Google sees two addresses for one page.
#
# What it changes, only in the hirescop.com server block:
#   1) `$uri/` in try_files becomes `$uri/index.html`, so the page is served directly at /pricing
#   2) a location that sends any address ending in / to the same address without it (/api/ and /.well-known/ are left alone)
#   3) a location for the pictures of the blog posts, https://hirescop.com/images/<name>, so that they are sent as pictures. Without it
#      they still show on the page, but Facebook, LinkedIn and WhatsApp may refuse them when a post is shared
# It backs up the files it edits, reloads nginx only if `nginx -t` passes, checks the live site afterwards, and puts the old
# config back if a check fails. Running it twice is safe.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "run as root (sudo)"; exit 1; }
command -v python3 >/dev/null || { echo "python3 is required"; exit 1; }

SITE=https://hirescop.com
# -R (not -r): the files in sites-enabled are normally symlinks, which -r skips. readlink: edit the real file, keep the symlink.
FOUND=$(grep -RlE 'server_name[^;]*[[:space:]]hirescop\.com' /etc/nginx/nginx.conf /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null || true)
[ -n "$FOUND" ] || { echo "No nginx config with server_name hirescop.com found"; exit 1; }
mapfile -t FILES < <(printf '%s\n' "$FOUND" | while IFS= read -r f; do readlink -f "$f"; done | sort -u)
echo "Site config(s):"; printf '  %s\n' "${FILES[@]}"

BACKUP="/root/nginx-no-trailing-slash-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP"; cp -a --parents "${FILES[@]}" "$BACKUP"; echo "Backup: $BACKUP"
restore() { echo "Putting the old config back"; for f in "${FILES[@]}"; do cp -a "$BACKUP$f" "$f"; done; }

code() { curl -s -o /dev/null --max-time 15 -w '%{http_code}' "$1" || true; }
target() { curl -s -o /dev/null --max-time 15 -w '%{http_code} %{redirect_url}' "$1" || true; }
API_BEFORE=$(code "$SITE/api/")

# Edit. Nothing is written unless every file was understood. Exit code 3: already applied.
rc=0
python3 - "${FILES[@]}" <<'PY' || rc=$?
import re, sys

MARK = "# one address per page: no slash at the end"
REDIRECT = r'''%(i)s%(mark)s (deploy/apply-no-trailing-slash.sh)
%(i)s# Clear-Site-Data: browsers remember the old 301 (/pricing -> /pricing/) and would loop between the two without it.
%(i)slocation ~ "^/(?!api/|\.well-known/).+/$" {
%(i)s    add_header Clear-Site-Data '"cache"' always;
%(i)s    rewrite ^/(.+)/$ https://hirescop.com/$1 permanent;
%(i)s}
%(i)s# The pictures of the blog posts, /images/<name>: no file ending tells nginx what they are.
%(i)slocation ~ "^/images/[a-z0-9-]+$" {
%(i)s    types { }
%(i)s    default_type image/webp;
%(i)s    add_header Cache-Control no-cache;
%(i)s    try_files $uri =404;
%(i)s}

'''


def blocks(text):
    """Yield (statement, start, end, [enclosing blocks]) for each `...;`, skipping comments and quoted strings."""
    stack, start, i = [], 0, 0
    while i < len(text):
        c = text[i]
        if c == "#" and (i == 0 or text[i - 1] in " \t\r\n;{}"):
            i = text.find("\n", i)
            if i < 0:
                return
            if not text[start:i].split("#")[0].strip():
                start = i + 1
        elif c in "\"'":
            i += 1
            while i < len(text) and text[i] != c:
                i += 2 if text[i] == "\\" else 1
        elif c == "{" and text[i - 1] != "$":
            stack.append({"head": text[start:i].strip(), "start": start + len(text[start:i]) - len(text[start:i].lstrip()), "names": []})
            start = i + 1
        elif c == "}" and "${" not in text[start:i]:
            if stack:
                stack.pop()
            start = i + 1
        elif c == ";":
            yield text[start:i].strip(), start, i, list(stack)
            start = i + 1
        i += 1


result, done = {}, False
for path in sys.argv[1:]:
    with open(path, encoding="utf-8", newline="") as f:
        text = f.read()
    done = done or MARK in text
    if MARK in text:
        continue
    found = []
    for statement, start, end, stack in blocks(text):
        server = next((b for b in stack if b["head"] == "server"), None)
        if server is None:
            continue
        words = statement.split()
        if words and words[0] == "server_name":
            server["names"] += words[1:]
        if words and words[0] == "try_files" and "$uri/" in words:
            found.append((start, end, stack[-1], server))
    edits = []
    for start, end, location, server in found:
        if "hirescop.com" not in server["names"]:
            continue
        if location["head"].split() != ["location", "/"]:
            sys.exit(f"{path}: `$uri/` is used in `{location['head']}`, not in `location /`. Edit it by hand; see deploy/nginx-canonical-redirects.conf")
        edits.append((start, end, text[start:end].replace("$uri/", "$uri/index.html")))
        line = text.rfind("\n", 0, location["start"]) + 1
        indent = re.match(r"[ \t]*", text[line:]).group()
        edits.append((line, line, REDIRECT % {"i": indent, "mark": MARK}))
    for start, end, new in sorted(edits, reverse=True):
        text = text[:start] + new + text[end:]
    if edits:
        result[path] = text

if not result:
    if done:
        sys.exit(3)
    sys.exit("No `try_files $uri $uri/ ...` found in the hirescop.com server block. Nothing was changed.")
for path, text in result.items():
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    print(f"Edited: {path}")
PY
if [ "$rc" = 3 ]; then echo "Already applied; checking the live site."
elif [ "$rc" != 0 ]; then restore; exit 1
else
  for f in "${FILES[@]}"; do diff -u "$BACKUP$f" "$f" || true; done
  if ! nginx -t; then restore; echo "nginx -t FAILED: nothing was reloaded"; exit 1; fi
  systemctl reload nginx; echo "nginx reloaded"
fi

check() {
  [ "$(code "$SITE/")" = 200 ] || { echo "  / is not 200"; return 1; }
  [ "$(code "$SITE/api/")" = "$API_BEFORE" ] || { echo "  /api/ no longer answers $API_BEFORE"; return 1; }
  for p in /pricing /about-us /contact-us /login /features/ai-resume-screening-software; do
    [ "$(target "$SITE$p")" = "200 " ] || { echo "  $p -> $(target "$SITE$p") (wanted 200)"; return 1; }
    [ "$(target "$SITE$p/")" = "301 $SITE$p" ] || { echo "  $p/ -> $(target "$SITE$p/") (wanted 301 $SITE$p)"; return 1; }
  done
}
for try in 1 2 3; do   # a reload takes a moment to reach every nginx worker
  sleep 2
  if check; then echo "OK: every page answers 200 without the slash, and the address with a slash is a 301 to it."; exit 0; fi
done
if [ "$rc" = 0 ]; then restore; nginx -t && systemctl reload nginx; echo "Live check FAILED: the old config is active again"; fi
exit 1
