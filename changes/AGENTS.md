# Minecraft-Mods/changes

**What:** Changelog entries waiting for the next release, one small file per PR.
**Why:** PRs running in parallel never edit the same lines of a `CHANGELOG.md`, so they never conflict; the release folds every file into the changelogs at once.

## Contents

One file per PR, named after its branch with `/` as `-`: `souls-rng-crystal-blade.md`. It is empty between releases (only this file).

```
# Souls RNG

### Added
- The Crystal Blade: a sword that roots mobs in crystal.

### Fixed
- Wind no longer stops gliding after a hit.
```

- First line: `# <Add-on name>` (the folder name with spaces), or `# Family Mods` for bundle news (an add-on added, removed or renamed).
- Then `### Added`, `### Changed`, `### Fixed`, `### Removed` (only the ones you need, in that order), each a list of `- ` lines written for the players: the kids read them in the release notes.
- The category also picks the next version: any **Removed** makes it a major release (worlds lose things), any **Added** a minor one, otherwise a patch.

## How agents help

- Every PR that changes an add-on's `packs/` or `src/` adds its file here (CI `conventions` fails otherwise; label `no-changelog` for changes players can't notice).
- Write it once the user confirmed the change in game, in the same branch.
- Never write version sections or edit `## Unreleased` by hand; `npm run changelog:release` (run by the Release workflow) folds these files in and removes them.

## Related

- `../tools/changelog.mjs` — checks these files (`npm run check`) and folds them in at release
- `../AGENTS.md` — "Commits, PR titles and changelogs"; `../docs/pr-lifecycle.md` (when to write it), `../docs/releases.md` (how it is released)
