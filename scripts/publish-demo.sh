#!/usr/bin/env bash
# pnpm publish:demo: puts the built demo on https://ui.appspring.app (ui D-62), so a customer or their agent can
# preview a theme file without this repository: https://ui.appspring.app/theme-preview.
#
# Redirects, not rewrites: the pages load their files by relative paths from dist/demo/. The targets have no
# .html, as the assets server serves them (one hop, not two).
# The site is the package's dist/ and fonts/ as `pnpm demo` serves them (the pages load ../tokens.css and
# ../fonts/), an assets-only Worker `ui-demo` on the custom domain ui.appspring.app. Run it after a release
# tag, from the tagged commit, under forspring/prd_deploy:
#
#   doppler run --project forspring --config prd_deploy -- pnpm publish:demo
#
# Peter approved the host on 2026-11-27 (D-64). It deploys with UI_DEMO_DEPLOY_TOKEN (forspring/prd_deploy), a
# user token with only Workers Scripts Write on the account and Workers Routes, DNS Write and Zone Read on
# appspring.app; the suite's deploy token has no rights on appspring.app.
#
# Nothing in it is secret: the repository is public and so is everything in dist/ (the red-line report shows
# only the demo's invented data).
set -euo pipefail
cd "$(dirname "$0")/.."
export CLOUDFLARE_API_TOKEN="${UI_DEMO_DEPLOY_TOKEN:?run it under doppler run --project forspring --config prd_deploy}"

# The old brand guide's addresses lead to the design book (D-290), and a redirect must never lead to nothing: the book's address is
# asked first, and only a 200 counts.
book=https://design.forspring.ai/
book_status=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$book") || true
if [ "${PUBLISH_BRAND_GUIDE:-}" = "1" ] && [ "$book_status" != "200" ]; then
  echo "brand guide: refused, $book answered ${book_status:-nothing}, not 200, and the guide's host would lead there; nothing is published (D-290)" >&2
  exit 1
fi

version=$(node -p 'require("./package.json").version')
site=$(mktemp -d)
trap 'rm -rf "$site"' EXIT
cp -R dist fonts "$site/"
# The design book has its own address and its own deploy (D-288), and the old brand guide's pages lead to it (D-290): neither is
# copied. test/publish-demo.test.ts holds this.
rm -rf "${site:?}/dist/book" "${site:?}/dist/demo/brand"
echo "design book: left out, its address is $book (D-288)"
# The alignment red-line report (D-66) at /alignment: the audit's 2x crops of every alignment finding on the
# demo's pages, drawn from this commit's dist/ by the local demo server. Errors show in the report; CI has
# already failed a release that has any.
port=4329
PORT=$port node scripts/demo.ts >/dev/null 2>&1 &
server=$!
trap 'kill $server 2>/dev/null || true; rm -rf "$site"' EXIT
for _ in $(seq 150); do curl -sf -o /dev/null "http://127.0.0.1:$port/dist/demo/" && break; sleep 0.2; done
demo="http://127.0.0.1:$port/dist/demo"
node dist/audit/cli.js "$demo/" "$demo/theme-preview.html" "$demo/buttons.html" "$demo/pages/lead.en.html" "$demo/pages/delete-site.en.html" \
  "$demo/pages/connect.en.html" "$demo/pages/org-picker.en.html" "$demo/pages/refused-role_too_low.en.html" \
  --budget-js 20kb --redlines "$site/alignment" >/dev/null || echo "alignment: the audit found errors; they are in the report"
kill $server 2>/dev/null || true
# The brand guide's pack (D-120): every product's brand files, the fonts with their licences, the tokens (CSS and DTCG JSON).
pack=$(mktemp -d)
guide=$(mktemp -d)
trap 'kill $server 2>/dev/null || true; rm -rf "$site" "$pack" "$guide"' EXIT
mkdir -p "$pack/forspring-brand/fonts" "$pack/forspring-brand/tokens"
cp -R dist/brand "$pack/forspring-brand/brand"
cp fonts/*.woff2 fonts/OFL-*.txt "$pack/forspring-brand/fonts/"
cp dist/tokens.css dist/fonts.css "$pack/forspring-brand/"
cp tokens/*.json "$pack/forspring-brand/tokens/"
# The one-page summary (demo/brand-onepage.ts), printed with the package's fonts; it and the zip stay at their old addresses.
node scripts/brand-pdf.ts dist/demo/brand/one-page.html "$pack/forspring-brand/forspring-brand.pdf"
mkdir -p "$site/dist/demo/brand"
cp "$pack/forspring-brand/forspring-brand.pdf" "$site/dist/demo/brand/forspring-brand.pdf"
(cd "$pack" && python3 -m zipfile -c forspring-brand.zip forspring-brand)
cp "$pack/forspring-brand.zip" "$site/dist/demo/brand/forspring-brand.zip"
cat >"$site/_redirects" <<'EOF'
/ /dist/demo/theme-preview 302
/theme-preview /dist/demo/theme-preview 302
/components /dist/demo/ 302
/buttons /dist/demo/buttons 302
EOF
if [ "$book_status" = "200" ]; then
  for path in /brand /brand/ /dist/demo/brand /dist/demo/brand/ /dist/demo/brand/index /dist/demo/brand/index.html \
    /dist/demo/brand/one-page /dist/demo/brand/one-page.html; do
    echo "$path $book 302" >>"$site/_redirects"
  done
else
  echo "/brand: no redirect, $book answered ${book_status:-nothing}, not 200 (D-290)"
fi
# The demo frames its own pages (same origin) and loads only its own files, plus a theme's https: or data: logo.
cat >"$site/_headers" <<'EOF'
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Content-Security-Policy: default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'
EOF
cat >"$site/wrangler.jsonc" <<EOF
{
  "name": "ui-demo",
  "compatibility_date": "2026-10-01",
  "assets": { "directory": ".", "not_found_handling": "404-page" },
  "routes": [{ "pattern": "ui.appspring.app", "custom_domain": true }],
  "workers_dev": false,
  "preview_urls": false
}
EOF
printf 'wrangler.jsonc\n' >"$site/.assetsignore"
(cd "$site" && wrangler deploy --message "ui v${version}")
echo "published ui v${version}: https://ui.appspring.app/theme-preview, red-lines at https://ui.appspring.app/alignment/"

# The old brand guide's host is published only when asked for: the design book replaces the guide (D-288).
if [ "${PUBLISH_BRAND_GUIDE:-}" != "1" ]; then
  echo "brand guide: left out, the design book replaces it; PUBLISH_BRAND_GUIDE=1 publishes its host (D-288)"
  exit 0
fi

# The brand guide's own host (D-120, Peter 3 Dec 2026: brand.forspring.ai). Its pages lead to the design book (scripts/brand-worker.ts,
# D-290), so none is copied; the files people link to are at the addresses they had. The custom domain adds that one hostname's record in the
# forspring.ai zone; nothing else in the zone, and not forspring.ai's own site or Worker, is touched.
cp "$pack/forspring-brand.zip" "$pack/forspring-brand/forspring-brand.pdf" "$guide/"
cp dist/tokens.css dist/fonts.css dist/components.css "$guide/"
cp -R dist/brand "$guide/brand"
mkdir -p "$guide/fonts" && cp fonts/*.woff2 "$guide/fonts/"
cp "$site/_headers" "$guide/_headers"
# The Worker (D-123) runs first: http -> https, the guide's pages -> the book, and HSTS on brand.forspring.ai. The custom domain brand.forspring.ai is attached
# to this Worker in Cloudflare (4 Dec 2026); the config names no route, so a deploy leaves it as it is and never asks the zone
# (the deploy token has no zone access, by design).
cp scripts/brand-worker.ts "$guide/worker.ts"
cat >"$guide/wrangler.jsonc" <<EOF
{
  "name": "forspring-brand",
  "compatibility_date": "2026-10-01",
  "main": "worker.ts",
  "assets": { "directory": ".", "binding": "ASSETS", "not_found_handling": "404-page", "run_worker_first": true },
  "workers_dev": false,
  "preview_urls": false
}
EOF
printf 'wrangler.jsonc\nworker.ts\n' >"$guide/.assetsignore"
(cd "$guide" && wrangler deploy --message "brand guide, ui v${version}")
echo "published the brand guide's host: https://brand.forspring.ai/ leads to $book, its files stay"
