#!/bin/sh
# Saves the Google and GitHub sign-in keys in .env and restarts the site if it runs in Docker.
#   On this machine:  sh scripts/signin-keys.sh
#   On the server:    ssh -t alpine-server sh /opt/apps/freelanzzers/scripts/signin-keys.sh
# Press Enter to keep a value as it is. Secrets are not shown while you type.
set -eu
umask 077
cd "$(dirname "$0")/.."
[ -t 0 ] || { echo "Run this in a terminal (with ssh, add -t)."; exit 1; }
touch .env

value() { sed -n "s/^$1=//p" .env | tail -n 1; }

root=$(value NEXT_PUBLIC_ROOT_DOMAIN); site=$(value NEXT_PUBLIC_SITE_URL)
echo "Enter these addresses with Google and GitHub:"
if [ -n "$root" ]; then
  echo "  GitHub callback:   https://$root/api/auth"
  echo "  Google redirects:  https://scout.$root/api/auth/google/callback"
  echo "                     https://dev.$root/api/auth/google/callback"
else
  site=${site:-http://localhost:${PORT:-3001}}
  echo "  GitHub callback:   $site/api/auth"
  echo "  Google redirect:   $site/api/auth/google/callback"
fi
echo "Get them at https://github.com/settings/developers and https://console.cloud.google.com/auth/clients"
echo

trap 'stty echo 2>/dev/null || true; rm -f .env.new' EXIT
trap 'exit 130' INT TERM

ask() { # name, label, secret?
  now=$(value "$1")
  printf '%s%s: ' "$2" "${now:+ (already set, Enter keeps it)}"
  [ -z "${3:-}" ] || stty -echo
  IFS= read -r new || true
  [ -z "${3:-}" ] || { stty echo; echo; }
  new=$(printf '%s' "$new" | tr -d ' \t\r')
  [ -n "$new" ] || return 0
  case $new in *[!A-Za-z0-9._~-]*) echo "That does not look like a key. Nothing was changed for $2."; return 0 ;; esac
  grep -v "^$1=" .env > .env.new || true
  # Keep a last line without a line break from joining ours.
  [ ! -s .env.new ] || [ -z "$(tail -c 1 .env.new)" ] || echo >> .env.new
  printf '%s=%s\n' "$1" "$new" >> .env.new
  cat .env.new > .env
}
ask GITHUB_CLIENT_ID     "GitHub client ID"
ask GITHUB_CLIENT_SECRET "GitHub client secret" secret
ask GOOGLE_CLIENT_ID     "Google client ID"
ask GOOGLE_CLIENT_SECRET "Google client secret" secret
chmod 600 .env

echo
for p in GITHUB GOOGLE; do
  if [ -n "$(value ${p}_CLIENT_ID)" ] && [ -n "$(value ${p}_CLIENT_SECRET)" ]; then echo "$p: ready"
  else echo "$p: not complete, so its button stays hidden"; fi
done

if command -v docker >/dev/null && [ -n "$(docker compose ps -q web 2>/dev/null)" ]; then
  docker compose up -d --no-build
  echo "The site has restarted with the new keys."
else
  echo "Saved in .env. Restart the site to use them."
fi
