# Minecraft-Mods/.github/workflows

**What:** GitHub Actions workflows for this repo.
**Why:** Catch broken builds and manifests on every push, turn a version tag into a public release the iPad can download, and put any branch on a device as a preview.

## Contents

| File | Runs on | Does |
|---|---|---|
| `ci.yml` | push to `main`, pull requests | First job `changes` (`tools/changes.mjs`): if only documentation changed (`*.md` except `CHANGELOG.md`), the next three jobs are skipped, which counts as passed. Then, in parallel: `npm ci`, `npm run check` (strict JSON + cross-references), `npm run build`, `npm run package`; uploads `dist/*.mcaddon` as a run artifact (14 days). Cancels older runs on the same ref. Second job `test`: `npm ci`, `npm run build`, `npm test`. Third job `gametest`: `npm run gametest` on a Linux Bedrock Dedicated Server (cached with `actions/cache`, keyed on `BDS_VERSION`); the results and measured numbers go to the run summary and to one **GameTests** comment on the PR that each push updates (`--report`, `tools/pr-comment.mjs`). All jobs must pass before a PR is merged |
| `pr.yml` | pull requests (opened, edited, new commits, labels) | Job `conventions`: `node tools/changelog.mjs pr`: title `<Scope>: <summary>`, a new `## Unreleased` entry in `<Addon>/CHANGELOG.md` for every add-on whose `packs/` or `src/` changed (label `no-changelog` skips this), one add-on per PR |
| `release.yml` | tag `v*` push; manual "Run workflow" | Tag must equal `v` + `package.json` version; root `CHANGELOG.md` must have that version's section (its release notes); secret `RELEASES_TOKEN` must exist; runs `npm test`; packages with `--check-against` the last release's `versions.json` (version must be higher); `gh release create` in `SSouik/minecraft-mods-releases` with every `.mcaddon`, `versions.json` and generated notes. Manual run = dry run: files uploaded as a run artifact, no release |
| `lifecycle.yml` | pull requests (opened, new commits, ready / draft, labels) | Job `playtest` (`tools/lifecycle.mjs`): labels the PR by kind (`kind:addon`, `kind:tools`, `kind:tests`, `kind:ci`, `kind:docs`, plus `addon:<folder>`), moves PRs that change an add-on's `packs/` or `src/` through `needs-playtest` -> `changes-requested` / `playtest-ok` (a new commit removes `playtest-ok`), and is the required check **`playtest`**: passes for PRs players can't notice, and for add-on PRs only with the label `playtest-ok` (Samuel only). With auto-merge on, that label is what merges an add-on PR |
| `preview.yml` | manual "Run workflow" on a branch (`npm run preview`); PRs that change an add-on's `packs/` or `src/`, or labelled `preview` (each push); PR closed; daily | Job `classify` decides (same rule as `playtest`). Job `publish`: `npm run check`, build, `package.mjs --preview`, replaces the pre-release `preview-<branch>` in `SSouik/minecraft-mods-releases` with `*-Preview.mcaddon` (own uuids, `[Preview]` names; see "Preview builds" in `../../AGENTS.md`), then on PRs keeps one **Preview** comment with the link and the playtest labels to use. Job `cleanup`: deletes the PR's preview when it closes, and daily every preview older than 7 days. Uses `RELEASES_TOKEN` |

## How to use

- Release: see `../../AGENTS.md`, "Package and release" (bump with `npm run version:set`, commit, `git tag vX.Y.Z`, `git push origin main --tags`, `gh run watch`).
- Both use `permissions: contents: read`; the only write access is the fine-grained `RELEASES_TOKEN`, limited to the releases repo. Agents never create, read or set it.
- Actions are pinned to major versions (`actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`); Node 24 in CI.
- Only committed files are built: uncommitted add-ons never reach a release.

## Related

- `../../tools/package.mjs` — packaging, version checks, release notes
