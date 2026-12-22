#!/usr/bin/env bash
# pnpm publish:brand-redirect: puts scripts/brand-worker.ts on https://brand.forspring.ai, where every address of the old brand guide
# leads to the design book (D-290). It deploys the Worker `forspring-brand` and nothing else, and needs no browser and no build:
#
#   doppler run --project forspring --config prd_deploy -- pnpm publish:brand-redirect
#   ... pnpm publish:brand-redirect --check     asks everything it asks before a deploy, and deploys nothing
#
# Before: what each old address (scripts/brand-old-addresses.txt) leads to answers 200, and the version that is live now is known; its
# id is printed with the command that brings it back. After: each old address on the host itself is a 301 to the right place that a
# browser keeps for a day, and the place answers 200. Anything else ends in exit 1 with the address named.
#
# scripts/publish-demo.sh calls it with PUBLISH_BRAND_GUIDE=1. The key is UI_DEMO_DEPLOY_TOKEN from
# the environment; it is never printed and never an argument.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${UI_DEMO_DEPLOY_TOKEN:?run it under doppler run --project forspring --config prd_deploy}"
case "${1:-}" in '' | --check) mode="${1:-deploy}" ;; *) echo "usage: publish-brand-redirect.sh [--check]" >&2; exit 64 ;; esac

worker=forspring-brand
export OLD_HOST=https://brand.forspring.ai
# A new version needs up to a minute to reach every server: an address that differs is asked again for this many seconds.
patience="${BRAND_REDIRECT_PATIENCE:-90}"
cf() { CLOUDFLARE_API_TOKEN="$UI_DEMO_DEPLOY_TOKEN" wrangler "$@"; }

# One question about one address, "ok <path> <target>" or "no <path> <target> <why>". They run eight at a time, each in its own bash.
answers() { curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$1" || true; }
target_is_there() {
  local status
  status=$(answers "$2")
  if [ "$status" = 200 ]; then echo "ok $1 $2"; else echo "no $1 $2 leads to $2, which answered ${status:-nothing}, not 200"; fi
}
redirect_is_right() {
  local got status to keep
  got=$(curl -s -o /dev/null -w '%{http_code} %header{location}\n%header{cache-control}\n' --max-time 20 "$OLD_HOST$1" || true)
  { read -r status to; read -r keep; } <<<"$got"
  if [ "$status" != 301 ]; then echo "no $1 $2 answered ${status:-nothing}, not 301"
  elif [ "$to" != "$2" ]; then echo "no $1 $2 leads to ${to:-nowhere}, not to $2"
  elif [[ ! ", $keep," =~ [,\ ]max-age=86400, ]]; then echo "no $1 $2 has cache-control \"$keep\", without max-age=86400"
  else target_is_there "$1" "$2"; fi
}
export -f answers target_is_there redirect_is_right

# ask <question> <"path target" lines>: the lines that are wrong, "<path> <target> <why>". A question that gave no answer at all is an
# error, never a pass.
ask() {
  local said
  said=$(xargs -P 8 -L 1 bash -c "$1 \"\$@\"" _ <<<"$2") || true
  if [ "$(grep -c '^\(ok\|no\) ' <<<"$said")" != "$(grep -c '' <<<"$2")" ]; then
    echo "brand redirect: not every address was asked" >&2
    return 1
  fi
  sed -n 's/^no //p' <<<"$said" | sort
}
name_them() { sed 's/^\([^ ]*\) [^ ]* /brand redirect: \1 /' <<<"$1" >&2; }

list=$(node scripts/brand-redirects.ts)
[ -n "$list" ] || { echo "brand redirect: scripts/brand-redirects.ts named no address" >&2; exit 1; }

wrong=$(ask target_is_there "$list")
if [ -n "$wrong" ]; then
  name_them "$wrong"
  echo "brand redirect: refused, nothing is published (D-290)" >&2
  exit 1
fi
echo "brand redirect: what the $(grep -c '' <<<"$list") old addresses lead to answers 200"

# The way back. One version has all the traffic; with two, or none that can be read, there is no single way back.
live=$(cf deployments status --name "$worker" --json | sed -n 's/.*"version_id": *"\([^"]*\)".*/\1/p') || live=""
if [[ ! "$live" =~ ^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$ ]]; then
  echo "brand redirect: refused, the version of $worker that is live now could not be read, so there would be no way back; nothing is published" >&2
  exit 1
fi
back="doppler run --project forspring --config prd_deploy -- sh -c 'CLOUDFLARE_API_TOKEN=\"\$UI_DEMO_DEPLOY_TOKEN\" wrangler rollback $live --name $worker --yes --message \"back from the redirect\"'"
echo "brand redirect: live now is version $live"
echo "brand redirect: the way back: $back"
if [ "$mode" = --check ]; then
  echo "brand redirect: checked, nothing is published"
  exit 0
fi

version=$(node -p 'require("./package.json").version')
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
cp scripts/brand-worker.ts "$dir/worker.ts"
# No file and no route: the custom domain is attached to this Worker in Cloudflare (4 Dec 2026), so a deploy leaves it as it is and
# never asks the zone (the deploy token has no zone access, by design).
cat >"$dir/wrangler.jsonc" <<EOF
{
  "name": "$worker",
  "compatibility_date": "2026-10-01",
  "main": "worker.ts",
  "workers_dev": false,
  "preview_urls": false
}
EOF
(cd "$dir" && cf deploy --message "the old brand guide leads to the design book, ui v${version}")

left=$list
until=$((SECONDS + patience))
while :; do
  wrong=$(ask redirect_is_right "$left")
  [ -n "$wrong" ] || break
  if [ "$SECONDS" -ge "$until" ]; then
    name_them "$wrong"
    echo "brand redirect: $OLD_HOST is out and not right. The way back: $back" >&2
    exit 1
  fi
  left=$(cut -d' ' -f1,2 <<<"$wrong")
  sleep 5
done
echo "published: every old address of $OLD_HOST is a 301 to the design book, kept for a day, and what it leads to answers 200"
