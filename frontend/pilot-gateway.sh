#!/bin/sh
set -eu
cd "$(dirname "$0")"
: "${BULL_HOST:?Set the certificate hostname}"
: "${BULL_USER:?Set the pilot username}"
: "${BULL_HASH:?Set a bcrypt hash using caddy hash-password}"
: "${BULL_CERT:?Set the absolute path to the certificate chain}"
: "${BULL_KEY:?Set the absolute path to the private key}"
test -r "$BULL_CERT"
test -r "$BULL_KEY"
caddy validate --config Caddyfile
exec caddy run --config Caddyfile
