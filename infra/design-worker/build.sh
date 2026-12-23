#!/usr/bin/env bash
# The forspring-design Workers Build: on a merge to main, build the design book and deploy it as the Worker
# `forspring-design` (design.forspring.ai). One trigger, branch main only, no pull-request builds: a PR deploys nothing.
# Build command: `bash infra/design-worker/build.sh`. Deploy command: `npx wrangler deploy --config infra/design-worker/site/wrangler.jsonc`.
# Workers Builds deploys with its own managed token: no secret in GitHub, none in a build variable.
# The site root is the book's folder, with the files its pages link above it beside them (the brand guide's way, D-120).
set -Eeuo pipefail
cd "$(dirname "$0")/../.."
sha="${WORKERS_CI_COMMIT_SHA:-$(git rev-parse HEAD)}"
short="${sha:0:7}"

pnpm install --frozen-lockfile
# The builder has no browser (the PNG step of `pnpm run build` needs one): the book is built alone, from the committed dist/
# (tokens, fonts, components, brand), which test/build.test.ts keeps equal to a full build.
node scripts/book.ts
# The committed dist/book is what people review: a book that differs from a fresh build is a commit that forgot `pnpm build`.
if ! git diff --quiet -- dist/book; then
  echo "design-worker: dist/book differs from a fresh build; run pnpm build and commit it" >&2
  git diff --stat -- dist/book >&2
  exit 1
fi

site=infra/design-worker/site
rm -rf "$site"
mkdir -p "$site/fonts" "$site/share"
cp -R dist/book/. "$site/"
cp dist/tokens.css dist/fonts.css dist/components.css dist/marketing.css "$site/"
cp -R dist/brand "$site/brand"
cp fonts/*.woff2 "$site/fonts/"
# The pages' share images (og:image, D-289), drawn beforehand and committed: the builder has no browser.
cp brand/book/share/*.png "$site/share/"
# Every logo, font and token of this commit in one file: page 01 links it.
node scripts/brand-zip.ts "$site/forspring-brand.zip"
# A file a page links beside the pages must be in the site: a link to nothing stops the build.
for f in $(grep -ohE 'href="[^":/#]+"' "$site"/*.html | sed 's/^href="//; s/"$//' | sort -u); do
  if [ ! -f "$site/$f" ]; then
    echo "design-worker: a page links $f, which is not in the site" >&2
    exit 1
  fi
done
# Every page says "Kit v<version>" (scripts/book.ts); <!--build--> right after it becomes the short sha. A reader sees no branch name.
for f in "$site"/*.html; do
  sed -i "s|<!--build-->| · ${short}|g" "$f"
done
printf '{"branch":"main","sha":"%s"}\n' "$sha" >"$site/build.json"
cp infra/design-worker/worker.ts infra/design-worker/_headers "$site/"
cp infra/design-worker/wrangler.jsonc "$site/wrangler.jsonc"
printf 'wrangler.jsonc\nworker.ts\n' >"$site/.assetsignore"
echo "design-worker: site ready, main @ ${short}, $(find "$site" -type f | wc -l) files"
