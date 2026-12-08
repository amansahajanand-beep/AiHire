#!/usr/bin/env bash
# Local test of the canonical-domain redirects. Does not touch the production server or any system nginx.
#
# Needs: bash (Git Bash is fine), curl, openssl, and an nginx binary.
#   NGINX_EXE=/c/tools/nginx/nginx.exe bash deploy/nginx-test/run-tests.sh      (Windows, Git Bash)
#   bash deploy/nginx-test/run-tests.sh                                          (nginx on PATH)
set -u
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
NGINX="${NGINX_EXE:-nginx}"
run="$here/.run"                       # throw-away prefix dir (git-ignored)
win() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi; }

command -v "$NGINX" >/dev/null 2>&1 || [ -x "$NGINX" ] || { echo "nginx not found. Set NGINX_EXE=/path/to/nginx(.exe)"; exit 2; }

# 0) the test config must carry the same redirect rules as the production reference file
prod="$repo/deploy/nginx-canonical-redirects.conf"
for needle in 'return 301 https://hirescop.com$request_uri;' 'server_name hirescop.com www.hirescop.com;' 'server_name www.hirescop.com;'; do
  grep -qF "$needle" "$prod" && grep -qF "$needle" "$here/nginx.test.conf" || { echo "FAIL: rule drifted between prod file and test config: $needle"; exit 1; }
done

# 1) prefix dir with config, stub site, self-signed cert (valid for both hostnames)
rm -rf "$run"; mkdir -p "$run/logs" "$run/certs" "$run/site" "$run/temp"
cp "$here/nginx.test.conf" "$run/nginx.conf"; cp "$here/site/index.html" "$run/site/"
MSYS_NO_PATHCONV=1 openssl req -x509 -nodes -newkey rsa:2048 -days 1 -keyout "$(win "$run")/certs/test.key" -out "$(win "$run")/certs/test.crt" \
  -subj "/CN=hirescop.com" -addext "subjectAltName=DNS:hirescop.com,DNS:www.hirescop.com" >/dev/null 2>&1 || { echo "openssl failed"; exit 2; }

P="$(win "$run")/"
"$NGINX" -p "$P" -c nginx.conf -t || exit 2
"$NGINX" -p "$P" -c nginx.conf &
sleep 1
cleanup() { "$NGINX" -p "$P" -c nginx.conf -s stop >/dev/null 2>&1; }
trap cleanup EXIT

# 2) requests: --resolve maps the real hostnames to 127.0.0.1 so nginx sees the genuine Host header
R=(--resolve hirescop.com:8080:127.0.0.1 --resolve www.hirescop.com:8080:127.0.0.1 --resolve hirescop.com:8443:127.0.0.1 --resolve www.hirescop.com:8443:127.0.0.1)
fail=0
check() {  # name url expected_status expected_location(or "-" for none)
  local name="$1" url="$2" want="$3" loc="$4" out status location hops
  out="$(curl -sS -k -o /dev/null -D - "${R[@]}" "$url")"
  status="$(printf '%s' "$out" | head -1 | awk '{print $2}')"
  location="$(printf '%s' "$out" | tr -d '\r' | awk 'tolower($1)=="location:"{print $2}')"
  if [ "$status" = "$want" ] && { [ "$loc" = "-" ] && [ -z "$location" ] || [ "$location" = "$loc" ]; }; then
    echo "PASS  $name"; echo "      $url -> $status ${location:-(no redirect)}"
  else
    echo "FAIL  $name"; echo "      $url -> $status ${location:-(no redirect)}   (wanted $want ${loc})"; fail=1
  fi
}
Q='/pricing?plan=growth'
check "http apex keeps path+query"   "http://hirescop.com:8080$Q"      301 "https://hirescop.com$Q"
check "http www keeps path+query"    "http://www.hirescop.com:8080$Q"  301 "https://hirescop.com$Q"
check "https www keeps path+query"   "https://www.hirescop.com:8443$Q" 301 "https://hirescop.com$Q"
check "http apex root"               "http://hirescop.com:8080/"       301 "https://hirescop.com/"
check "http www root"                "http://www.hirescop.com:8080/"   301 "https://hirescop.com/"
check "https www root"               "https://www.hirescop.com:8443/"  301 "https://hirescop.com/"
check "https apex does NOT redirect" "https://hirescop.com:8443$Q"     200 "-"
check "https apex root no redirect"  "https://hirescop.com:8443/"      200 "-"
echo; [ "$fail" = 0 ] && echo "ALL PASSED: every variation is a single 301 to https://hirescop.com and the canonical host is untouched." || echo "SOME TESTS FAILED"
exit "$fail"
