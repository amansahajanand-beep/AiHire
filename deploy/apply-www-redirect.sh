#!/usr/bin/env bash
# Run ON THE SERVER as root (sudo bash apply-www-redirect.sh). Makes https://hirescop.com the only canonical host:
#   http://hirescop.com, http://www.hirescop.com, https://www.hirescop.com  ->  301  https://hirescop.com$request_uri
# It backs up /etc/nginx first, reuses the certificate the existing hirescop.com block already uses, never reloads nginx
# unless `nginx -t` passes, and restores the backup if the test fails. DNS and the app are not touched.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "run as root (sudo)"; exit 1; }

BACKUP="/root/nginx-backup-$(date +%Y%m%d-%H%M%S)"
cp -a /etc/nginx "$BACKUP"; echo "Backup: $BACKUP"
restore() { echo "Restoring backup"; rm -rf /etc/nginx && cp -a "$BACKUP" /etc/nginx; }

# 1) every enabled config that names the apex
FILES=$(grep -rlE 'server_name[^;]*[[:space:]]hirescop\.com|server_name[[:space:]]+hirescop\.com' /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null || true)
[ -n "$FILES" ] || { echo "No nginx config with server_name hirescop.com found"; exit 1; }
echo "Site config(s):"; echo "$FILES"
MAIN=$(echo "$FILES" | head -1)
CERT=$(grep -m1 -E '^\s*ssl_certificate\s' "$MAIN" | sed -E 's/.*ssl_certificate\s+([^;]+);.*/\1/')
KEY=$(grep -m1 -E '^\s*ssl_certificate_key\s' "$MAIN" | sed -E 's/.*ssl_certificate_key\s+([^;]+);.*/\1/')
[ -n "$CERT" ] && [ -n "$KEY" ] || { echo "Could not read the certificate paths from $MAIN"; exit 1; }
echo "Certificate: $CERT"

# 2) remove www.hirescop.com from the existing server_name lines only
for f in $FILES; do sed -i -E '/^\s*server_name\s/ s/\s+www\.hirescop\.com//g' "$f"; done

# 3) dedicated www blocks: HTTP and HTTPS, both one hop straight to the apex
cat > /etc/nginx/conf.d/hirescop-www-redirect.conf <<CONF
# https://www.hirescop.com and http://www.hirescop.com -> https://hirescop.com (301, path and query kept)
server {
    listen 80;
    listen [::]:80;
    server_name www.hirescop.com;
    return 301 https://hirescop.com\$request_uri;
}
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name www.hirescop.com;
    ssl_certificate     $CERT;
    ssl_certificate_key $KEY;
    return 301 https://hirescop.com\$request_uri;
}
CONF

# 4) test first; reload only on success
if nginx -t; then
  systemctl reload nginx && echo "nginx reloaded"
else
  restore; nginx -t || true; echo "nginx -t FAILED: nothing was reloaded, backup restored"; exit 1
fi
