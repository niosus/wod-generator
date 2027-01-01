---
name: bump-version
description: >-
  Bump the WODROLL app version in package.json using SemVer reasoning. Use
  before finishing, committing or opening a PR for any change to code, data,
  styles, assets, tests, tooling or config in this repo. Skip only for
  read-only Q&A. Idempotent: safe to run again after more edits.
---

# Bump WODROLL version

`package.json` is the single source of truth. Vite injects it as `__APP_VERSION__` and the footer badge `#appVersionBadge` shows it. Every PR must carry exactly one bump, relative to `main`.

## How it works

The helper computes the target from the version on **origin/main**, not from the working copy. So:

- re-running never double-bumps (it reports "Already bumped");
- if scope grows (patch -> minor), re-run with the higher level and it upgrades the bump;
- when another PR merged first, the base moves and the next run picks the next number (rebase first).

## Steps

1. Analyse the change:

   ```sh
   node .agents/skills/bump-version/scripts/bump_version.mjs suggest
   ```

   It prints changed files, signals and a suggested level. It is a heuristic: confirm or override it using the rubric below.
2. Apply the bump (updates `package.json` and `package-lock.json`):

   ```sh
   node .agents/skills/bump-version/scripts/bump_version.mjs <patch|minor|major|X.Y.Z>
   ```
3. Verify: `node .agents/skills/bump-version/scripts/bump_version.mjs check` (exit 0 = version is above main), then `npm test && npm run build` if code or data changed.
4. Say the bump in the commit subject and PR description, e.g. `feat(timer): ... (v4.1.0)` and "Version 4.0.23 -> 4.1.0 (minor: new user-facing feature)".

## Rubric: apply SemVer from the user's point of view

The "public API" of this app is what users see and keep: the UI and features, shared workout URLs, and data saved in the browser.

- **MAJOR**: something users rely on stops working. Old share links decode wrongly or fail, saved localStorage data is lost or needs migration, a feature is removed, or a workflow is fundamentally redesigned. Use only when clearly warranted or requested.
- **MINOR**: new user-facing capability that is backward compatible: a new screen, mode, setting or feature (e.g. a timer that survives reloads). Several features in one PR is still one minor.
- **PATCH**: everything else: bug fixes, refactors, perf, accessibility polish, new movements or animations (content, not a new capability), copy and style tweaks, dependency updates, tests, CI and tooling.

Decide by the highest-impact change in the PR, and when unsure between two levels ask: "could a user notice a new thing they can do?" (minor) or "could an existing link or saved data break?" (major).

Conventional-commit hints: `feat:` suggests minor, `fix:`/`refactor:`/`perf:`/`chore:`/`test:`/`docs:` suggest patch, `!` or `BREAKING CHANGE` suggests major.

## Gotchas

- Do not use `npm version` or edit the number by hand; the helper keeps `package-lock.json` in step.
- Screenshot tests pin the badge text to a baseline version (`BASELINE_VERSION_TEXT` in `e2e/screenshots.spec.js`), so a bump does not change baselines.
- Stacked PRs: bump each relative to its own base; fix collisions at rebase time by re-running the helper.
- Pass `--base <ref>` for a branch stacked on something other than main, `--dry-run` to preview, `--no-fetch` when offline.
