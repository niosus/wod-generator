#!/bin/sh
# Run the e2e suite inside the same Playwright Docker image CI uses, so
# screenshot baselines match CI pixel for pixel. Extra args go to Playwright:
#   npm run test:e2e:docker                       # compare against baselines
#   npm run test:e2e:update-screenshots           # rewrite baselines
#   npm run test:e2e:docker -- e2e/screenshots.spec.js
# Keep the image tag in sync with @playwright/test in package.json and the
# `container:` image in .github/workflows/ci.yml.
set -e
IMAGE="mcr.microsoft.com/playwright:v1.66.0-noble"
# CI runs on x86_64; force the same architecture so fonts rasterize identically.
exec docker run --rm --platform linux/amd64 --ipc=host \
  -v "$PWD":/work -v /work/node_modules -w /work -e CI=1 \
  "$IMAGE" sh -c "npm ci --no-audit --no-fund && npx playwright test $*"
