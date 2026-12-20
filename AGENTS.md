# Agent instructions

## Versioning (mandatory)

Every change set that edits files must bump the app version once, using the `bump-version` skill
(`.agents/skills/bump-version/SKILL.md`).
Before finishing, committing or opening a PR run:

```sh
node .agents/skills/bump-version/scripts/bump_version.mjs suggest
node .agents/skills/bump-version/scripts/bump_version.mjs <patch|minor|major>
```

Read the skill for the SemVer rubric. The bump is relative to `origin/main`, so re-running is safe.

## Commits and pull requests

Never add AI attribution: no `Co-Authored-By` trailers, no "Generated with ..." lines, and no mention of
any AI tool or assistant in commit messages, PR titles or PR descriptions. Write them as the repo owner would.
