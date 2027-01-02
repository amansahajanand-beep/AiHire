#!/usr/bin/env bash
# Local test of deploy/apply-no-trailing-slash.sh: runs the real script against a throw-away nginx whose config looks like the
# live one. Does not touch the production server or any system nginx. Needs bash, curl, openssl, python and an nginx binary:
#   NGINX_EXE=/c/tools/nginx/nginx.exe bash deploy/nginx-test/run-slash-tests.sh      (Windows, Git Bash)
set -u
here="$(cd "$(dirname "$0")" && pwd)"; NGINX="$(command -v "${NGINX_EXE:-nginx}")" || { echo "nginx not found. Set NGINX_EXE"; exit 2; }
win() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi; }
run="$here/.run/slash"; rm -rf "$run"; P="$(win "$here/.run")/slash/"; CURL="$(command -v curl)"
mkdir -p "$run"/{logs,temp,certs,bin,root,etc/nginx/sites-enabled,etc/nginx/conf.d,site/{assets,api,images}}
PY=python3; python3 -c '' 2>/dev/null || PY=python; PY="$(command -v $PY)"

# The site: the same folder layout as dist/
for p in pricing about-us contact-us login features/ai-resume-screening-software; do mkdir -p "$run/site/$p"; echo "page $p" > "$run/site/$p/index.html"; done
echo "page home" > "$run/site/index.html"; echo "app shell" > "$run/site/app-shell.html"; echo "js" > "$run/site/assets/a.js"
echo "blog picture" > "$run/site/images/best-ai-tools"; echo "own picture" > "$run/site/images/team.webp"
MSYS_NO_PATHCONV=1 openssl req -x509 -nodes -newkey rsa:2048 -days 1 -keyout "${P}certs/k" -out "${P}certs/c" -subj "/CN=hirescop.com" >/dev/null 2>&1 || exit 2

cat > "$run/nginx.conf" <<CONF
worker_processes 1; error_log logs/error.log; pid logs/nginx.pid; events { worker_connections 64; }
http { access_log off; default_type text/html; port_in_redirect off; include etc/nginx/sites-enabled/*; }
CONF
live='server {
    server_name hirescop.com www.hirescop.com;
    root site;   # a { brace; in a comment
    index index.html;
    location /api/ { return 404 "{}"; }

    # the app
    location / {
        try_files $uri $uri/ /app-shell.html;
    }
    listen 8443 ssl; # managed by Certbot
    ssl_certificate certs/c;
    ssl_certificate_key certs/k;
}
server {
    listen 8443 ssl;
    server_name other.example;
    root site;
    ssl_certificate certs/c;
    ssl_certificate_key certs/k;
    location / { try_files $uri $uri/ =404; }
}
'
conf="$run/etc/nginx/sites-enabled/hirescop"; printf '%s' "$live" > "$conf"

# Stand-ins for the server's own commands, and a copy of the script that uses the throw-away folders
cat > "$run/bin/id" <<<$'#!/bin/sh\necho 0'
cat > "$run/bin/python3" <<<"#!/bin/sh
exec \"$PY\" \"\$@\""
cat > "$run/bin/nginx" <<<"#!/bin/sh
[ -z \"\${FAIL_TEST:-}\" ] || exit 1
exec \"$NGINX\" -p \"$P\" -c nginx.conf \"\$@\""
cat > "$run/bin/systemctl" <<<"#!/bin/sh
echo reload >> \"$run/reloads\"; exec \"$NGINX\" -p \"$P\" -c nginx.conf -s reload"
cat > "$run/bin/curl" <<<"#!/bin/sh
[ -z \"\${FAIL_LIVE:-}\" ] || { printf 500; exit 0; }
exec \"$CURL\" -k --connect-to ::127.0.0.1:8443 \"\$@\""
chmod +x "$run"/bin/*
sed -e "s#/etc/nginx#$run/etc/nginx#g" -e "s#/root/#$run/root/#g" "$here/../apply-no-trailing-slash.sh" > "$run/apply.sh"
apply() { env "$@" PATH="$run/bin:$PATH" bash "$run/apply.sh" > "$run/out.txt" 2>&1; }

"$NGINX" -p "$P" -c nginx.conf & 
trap '"$NGINX" -p "$P" -c nginx.conf -s stop >/dev/null 2>&1' EXIT
for _ in $(seq 40); do "$run/bin/curl" -s -o /dev/null --max-time 2 https://hirescop.com/ && break; sleep 0.25; done   # until it answers

fail=0
ok() { if [ "$2" = "$3" ]; then echo "PASS  $1"; else echo "FAIL  $1: got [$2], wanted [$3]"; fail=1; fi; }
get() { "$run/bin/curl" -s -o /dev/null --max-time 10 -w '%{http_code} %{redirect_url}' "$1"; }
type() { "$run/bin/curl" -s -o /dev/null --max-time 10 -w '%{http_code} %{content_type}' "$1" | sed 's/^200 //'; }
body() { "$run/bin/curl" -s --max-time 10 "$1"; }
S=https://hirescop.com

echo "== before (the reported problem)"
ok "/pricing is sent to /pricing/"           "$(get $S/pricing)"  "301 $S/pricing/"
ok "/pricing/ is 200"                        "$(get $S/pricing/)" "200 "
ok "a blog picture is sent, but not as one"  "$(body $S/images/best-ai-tools) $(type $S/images/best-ai-tools)" "blog picture text/html"

echo "== nothing is changed when something is wrong"
apply FAIL_TEST=1; ok "nginx -t fails: script fails" "$?" 1
ok "nginx -t fails: config restored"         "$(cat "$conf")" "${live%$'\n'}"
ok "nginx -t fails: no reload"               "$(cat "$run/reloads" 2>/dev/null)" ""
apply FAIL_LIVE=1; ok "live check fails: script fails" "$?" 1
ok "live check fails: config restored"       "$(cat "$conf")" "${live%$'\n'}"
printf '%s' "${live/location \/ \{/location ~ ^/x \{}" > "$conf"; odd="$(cat "$conf")"
apply A=; ok "unknown layout: script fails"  "$?" 1
ok "unknown layout: config untouched"        "$(cat "$conf")" "$odd"
printf '%s' "$live" > "$conf"

echo "== after the script"
apply A=; ok "script succeeds" "$?" 0; [ "$fail" = 0 ] || cat "$run/out.txt"
for p in pricing about-us contact-us login features/ai-resume-screening-software; do
  ok "/$p"  "$(get $S/$p) $(body $S/$p)" "200  page $p"
  ok "/$p/" "$(get $S/$p/)"              "301 $S/$p"
done
ok "home page"                               "$(get $S/) $(body $S/)" "200  page home"
ok "query string is kept"                    "$(get "$S/pricing/?plan=growth&a=b")" "301 $S/pricing?plan=growth&a=b"
ok "www with a slash goes to the apex"       "$(get https://www.hirescop.com/pricing/)" "301 $S/pricing"
ok "folder without a page: app shell"        "$(get $S/features) $(body $S/features)" "200  app shell"
ok "app route without HTML of its own"       "$(get $S/pricing/starter) $(body $S/pricing/starter)" "200  app shell"
ok "app route with a slash"                  "$(get $S/dashboard/)" "301 $S/dashboard"
ok "double slash cannot leave the site"      "$(get $S//evil.example/)" "301 $S/evil.example"
ok "/api/ is left alone"                     "$(get $S/api/) $(get $S/api/jobs/)" "404  404 "
ok "asset is served"                         "$(get $S/assets/a.js)" "200 "
ok "a blog picture is sent as a picture"     "$(body $S/images/best-ai-tools) $(type $S/images/best-ai-tools)" "blog picture image/webp"
ok "a missing blog picture is a 404"         "$(get $S/images/none)" "404 "
ok "the website's own pictures still work"   "$(body $S/images/team.webp)" "own picture"
ok "the redirect clears the remembered 301"  "$("$run/bin/curl" -s -o /dev/null -D - $S/pricing/ | tr -d '\r' | grep -ci '^Clear-Site-Data: "cache"$')" 1
ok "normal pages do not clear the cache"     "$("$run/bin/curl" -s -o /dev/null -D - $S/pricing | grep -ci '^Clear-Site-Data')" 0
ok "another site in the same file unchanged" "$(grep -c 'try_files $uri $uri/ =404;' "$conf")" 1
once="$(cat "$conf")"; apply A=; ok "second run succeeds" "$?" 0; ok "second run changes nothing" "$(cat "$conf")" "$once"

echo; [ "$fail" = 0 ] && echo "ALL PASSED" || echo "SOME TESTS FAILED"; exit "$fail"
