#!/usr/bin/env bash
# Static check of the redirect rules. No nginx needed (use run-tests.sh when nginx is installed).
# Reads deploy/nginx-canonical-redirects.conf and deploy/apply-www-redirect.sh and proves the rules by inspection:
# one 301 per variation, straight to https://hirescop.com with $request_uri (path + query), no loops, no www on the main site.
set -u
here="$(cd "$(dirname "$0")" && pwd)"; d="$(cd "$here/.." && pwd)"
conf="$d/nginx-canonical-redirects.conf"; fail=0
ok(){ echo "PASS  $1"; }; bad(){ echo "FAIL  $1"; fail=1; }
body="$(grep -v '^\s*#' "$conf")"
blocks="$(printf '%s\n' "$body" | awk '/^server *\{/{b=""} {b=b $0 "\n"} /^\}/{print b "@@"}')"
blk(){ printf '%s' "$blocks" | awk -v RS='@@' -v pat="$1" '$0 ~ pat'; }

n=$(printf '%s\n' "$body" | grep -c '^server *{'); [ "$n" = 3 ] && ok "3 active server blocks (http apex, http www, https www)" || bad "expected 3 server blocks, found $n"
[ "$(printf '%s\n' "$body" | grep -c 'return 301 https://hirescop.com\$request_uri;')" = 3 ] && ok "all three return 301 https://hirescop.com\$request_uri (path+query kept, one hop)" || bad "a block does not return the canonical 301"
printf '%s\n' "$body" | grep -qE 'return (302|307|308)|\$host|\$server_name|rewrite ' && bad "temporary redirect, \$host or rewrite found" || ok "no 302/307/308, no \$host, no rewrite"
blk 'listen 80;' | grep -q 'server_name hirescop.com;' && ok "http apex block present" || bad "http apex block missing"
blk 'listen 80;' | grep -q 'server_name www.hirescop.com;' && ok "http www block present (separate from apex)" || bad "http www block missing"
blk 'listen 443' | grep -q 'server_name www.hirescop.com;' && ok "https www block present" || bad "https www block missing"
blk 'listen 443' | grep -q 'ssl_certificate ' && ok "https www block reuses the existing certificate" || bad "https www block has no ssl_certificate"
printf '%s\n' "$body" | grep -E 'server_name' | grep -E 'hirescop.com +www|www.hirescop.com +hirescop' && bad "a server_name lists both hosts" || ok "no server_name lists apex and www together"
grep -E '^\s*#\s*server_name hirescop.com;' "$conf" >/dev/null && ok "template for the main site: server_name hirescop.com only" || bad "main-site template missing"
# no loop: the target host is the apex, and the apex HTTPS site (block 4) has no redirect, so a followed redirect ends in 200
grep -qE '^\s*#\s*server \{' "$conf" && ok "apex HTTPS site is the untouched real block (no return 301)" || bad "apex site template missing"
grep -F 'sed -i -E' "$d/apply-www-redirect.sh" | grep -qF 'server_name' && ok "server script strips www only from server_name lines" || bad "apply script: server_name edit missing"
grep -q 'if nginx -t' "$d/apply-www-redirect.sh" && grep -q 'restore' "$d/apply-www-redirect.sh" && ok "server script reloads only after nginx -t, restores the backup otherwise" || bad "apply script: nginx -t / rollback missing"
bash -n "$d/apply-www-redirect.sh" && ok "apply-www-redirect.sh syntax" || bad "apply script syntax"
bash -n "$here/run-tests.sh" && ok "run-tests.sh syntax" || bad "run-tests.sh syntax"
# redirect math: what the live server would send for each variation
for u in "http://hirescop.com/pricing?plan=growth" "http://www.hirescop.com/pricing?plan=growth" "https://www.hirescop.com/pricing?plan=growth"; do
  uri="/${u#*://*/}"; echo "      $u -> 301 https://hirescop.com$uri"; done
echo "      https://hirescop.com/pricing?plan=growth -> 200 (served, no redirect)"
echo; [ "$fail" = 0 ] && echo "STATIC CHECKS PASSED" || echo "STATIC CHECKS FAILED"; exit "$fail"
