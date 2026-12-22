# Minecraft-Mods/.github/workflows

**What:** GitHub Actions workflows for this repo.
**Why:** Catch broken builds and manifests on every push, turn a version tag into a public release the iPad can download, and put any branch on a device as a beta.

## Contents

| File | Runs on | Does |
|---|---|---|
| `ci.yml` | push to `main`, pull requests; started by `release-start.yml` for the Release PR | First job `changes` (`tools/changes.mjs`): if only documentation changed (`*.md` except `CHANGELOG.md`), the next three jobs are skipped, which counts as passed. Then, in parallel: `npm ci`, `npm run check` (strict JSON + cross-references), `npm run build`, `npm run package`; uploads `dist/*.mcaddon` as a run artifact (14 days). Cancels older runs on the same ref. Second job `test`: `npm ci`, `npm run build`, `npm test`. Third job `gametest`: `npm run gametest` on a Linux Bedrock Dedicated Server (cached with `actions/cache`, keyed on `BDS_VERSION`); the results and measured numbers go to the run summary and to one **GameTests** comment on the PR that each push updates (`--report`, `tools/pr-comment.mjs`). All jobs must pass before a PR is merged |
| `pr.yml` | pull requests (opened, edited, new commits, labels); started by `release-start.yml` for the Release PR | Job `conventions`: `node tools/changelog.mjs pr`: title `<Scope>: <summary>`, a change file `changes/<branch>.md` (or a new `## Unreleased` entry) for every add-on whose `packs/` or `src/` changed (label `no-changelog` skips this; the Release PR needs none), one add-on per PR |
| `release-start.yml` | manual "Run workflow" on `main`: the **Release button** (Samuel; agents only when asked) | Picks the version (`auto` = `changelog.mjs suggest`, or patch / minor / major / x.y.z), makes `release/v<version>` with `version:set` + `changelog:release` + `check`, pushes, opens the PR `Release: v<version>` with the notes and a link to its beta, labels it `needs-playtest`. Its pushes and PR use `GITHUB_TOKEN`, which starts no other workflow, so it starts `ci.yml`, `pr.yml` (with the title) and `beta.yml` on the branch with `workflow_dispatch`. Needs the repo setting "Allow GitHub Actions to create and approve pull requests" (on since 2026-12-22) |
| `release.yml` | push to `main` changing `package.json` to an untagged version (= a merged Release PR); tag `v*` push; manual "Run workflow" | Tag must equal `v` + `package.json` version; root `CHANGELOG.md` must have that version's section (its release notes); runs `npm test`; packages with `--check-against` the last release's `versions.json` (version must be higher); `gh release create` in this repo with every `.mcaddon`, `versions.json` and generated notes, which also tags `v<version>` on the merge commit (a `GITHUB_TOKEN` tag, so this workflow doesn't run twice). Manual run = dry run: files uploaded as a run artifact, no release |
| `lifecycle.yml` | pull requests (opened, new commits, ready / draft, labels) | Job `playtest` (`tools/lifecycle.mjs`): labels the PR by kind (`kind:addon`, `kind:tools`, `kind:tests`, `kind:ci`, `kind:docs`, plus `addon:<folder>`), moves PRs that change an add-on's `packs/` or `src/` through `needs-playtest` -> `changes-requested` / `playtest-ok` (a new commit removes `playtest-ok`), and is the required check **`playtest`**: passes for PRs players can't notice, and for add-on PRs only with the label `playtest-ok` (Samuel's approval: he adds it, or an agent on his say-so in chat, with a PR comment quoting him). With auto-merge on, that label is what merges an add-on PR |
| `beta.yml` | manual "Run workflow" on a branch (`npm run beta`); PRs that change an add-on's `packs/` or `src/`, or labelled `beta` (each push); PR closed; daily | Job `classify` decides (same rule as `playtest`). Job `publish`: `npm run check`, build, `package.mjs --beta`, replaces the pre-release `beta-<branch>` in this repo with `*-Beta.mcaddon` (own uuids, `[Beta]` names; see "Beta builds" in `../../AGENTS.md`), then on PRs keeps one **Beta** comment with the link and the playtest labels to use. Job `cleanup`: deletes the PR's beta when it closes, and daily every beta older than 7 days (also old `preview-*` ones; betas were called previews until 2026-12-22) |
| `beta-delete.yml` | manual "Run workflow": **Delete betas** | Input `which`: `all` (default) deletes every `beta-*` and old `preview-*` release and tag, even tags left without a release; or a branch name for just that branch's beta. Never touches real releases (`v*`) |

## How to use

- Release: the button **Start a release** (see `../../docs/releases.md`). How a PR moves through the labels and checks: `../../docs/pr-lifecycle.md`.
- Workflows default to `permissions: contents: read`; only the jobs that need it get more (`contents: write` for releases and betas, `pull-requests: write` for comments and labels). No personal tokens or secrets: everything uses `GITHUB_TOKEN`.
- Actions are pinned to major versions (`actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`); Node 24 in CI.
- Only committed files are built: uncommitted add-ons never reach a release.

## Related

- `../../tools/package.mjs` — packaging, version checks, release notes
