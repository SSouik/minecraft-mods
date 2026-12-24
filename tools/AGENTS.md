# Minecraft-Mods/tools

**What:** Node scripts shared by every add-on in the repo. Run on the PC, not in the game.
**Why:** One build, deploy and release path for all add-ons, instead of a copy per add-on.

## Contents

| File | What |
|---|---|
| `addons.mjs` | Finds add-ons (top-level folders with `packs/BP/manifest.json`); validates names given on the command line |
| `build.mjs` | Runs `tsc -p <Addon>/tsconfig.json` for each add-on (all, or the names given). Exits non-zero if any fail |
| `check.mjs` | Strict JSON parse of every `.json` under each add-on's `packs/`, then the cross-reference check (`npm run check`; `package.mjs` calls the JSON part) |
| `xref.mjs` | Cross-reference check (an add-on may use what the add-ons its BP manifest depends on define, e.g. Cooper City Kitchen uses Cooper City Core's textures, models and blocks; those are loaded even when only the room is checked): unique item/block/entity IDs (across add-ons); recipes, item catalog and item components only use defined IDs; item icons in `item_texture.json`, block textures in `terrain_texture.json`, `RP/blocks.json` entries; every texture path has an image; block/attachable/entity geometry, animations and render controllers defined in RP; translation keys in `en_US.lang`. Game content is allowed: names without the add-on's namespace, and texture paths in `VANILLA_TEXTURES` (add new game textures there, after checking `04-Reference/Minecraft-Bedrock/vendor/bedrock-samples`). Run alone: `node tools/xref.mjs [Addon ...]` |
| `size.mjs` | Size report (`npm run size`, also printed by `npm run check`): per add-on blocks, block variants (states x placement traits), ticking blocks, items, entities, model cubes, textures (count and KB), files; plus the total for all add-ons. Warns (never fails) when a number is over `BUDGET` (per add-on) or `TOTAL_BUDGET` (all together); in CI the warnings show on the PR. Budgets are rules of thumb set 2026-12-21; change them there |
| `changelog.mjs` | Changelogs and PR titles (see "Commits, PR titles and changelogs" in `../AGENTS.md`). `lint`: format of every `CHANGELOG.md` (also in `npm run check`). Also checks the change files in `../changes/`. `release`: folds the change files into each `## Unreleased` and removes them, then Unreleased -> `## <version> - <date>` everywhere plus the Family Mods section (`npm run changelog:release`). `suggest [auto|patch|minor|major|x.y.z]`: next version from what's waiting (Removed -> major, Added -> minor, else patch), prints `version=`, `bump=`, `why=` (`release-start.yml`). `notes [version]`: print that section. `pr`: the CI check of a PR's title, change file (or Unreleased entry) and one-add-on rule (env `TITLE`, `BASE`, `HEAD`, `NO_CHANGELOG`) |
| `package.mjs` | Validates manifests (all versions = `package.json` version, BP->RP dependency, `build/` script present), writes `dist/<Addon>.mcaddon`, `dist/Family-Mods.mcaddon`, `dist/versions.json`, `dist/release-notes.md` (per add-on download links, this version and always-newest, plus "What's new" from the root `CHANGELOG.md`; with `--check-against` it fails when that section is missing). Own zip writer (deflate, fixed timestamps: same input = same bytes). `--check-against <url|file>` fails unless the version is higher than that release (404 = first release). `--out <dir>`. `--beta <tag>`: a beta build instead (`<Addon>-Beta.mcaddon`, `Family-Mods-Beta.mcaddon`, `beta-notes.md`; uuids derived from the real ones by UUID v5, `[Beta] ` names, version = UTC build time `[YYYY, MMDD, HHMM]` or `--beta-version`; `--beta-ref` names the source in descriptions and notes). Used by `beta.yml` |
| `beta.mjs` | `npm run beta [-- <branch>]`: checks the branch is pushed (local = GitHub), runs the Beta workflow on it, watches the run, prints the download link. `betaTag(branch)` = the release tag (same rule as `beta.yml`) |
| `gametest.mjs` | `npm run gametest [-- --keep] [-- --timeout <s>]`: downloads Bedrock Dedicated Server `BDS_VERSION` once (cache: `%LOCALAPPDATA%\minecraft-bds`, `~/.cache/minecraft-bds` on Linux, `MCMODS_BDS_CACHE` overrides), builds the add-ons and `gametest/`, stages a server in a fixed folder `<cache>/<version>-run-<1..3>` (same path every run, so Windows Firewall asks only once; a lock folder lets up to 3 runs share the cache) with a flat world that has the Beta APIs experiment on (template `level.dat` made once by booting BDS, then patched), every add-on's BP/RP and the test pack (plus generated content lists, Cooper City Core's compiled build kit blueprints as `blueprints.js` and the `mcmods:floor` structure), runs `/gametest runset mcmods`, reads the `[GT]` lines, prints results. `--report <file.md>` also writes them as markdown (CI: run summary and PR comment). Exit 1 on failure |
| `changes.mjs` | `node tools/changes.mjs <base> <head>` prints `code=true|false` for the CI `changes` job: false only when every changed file is `*.md` other than `CHANGELOG.md`; no usable base means true |
| `lifecycle.mjs` | PR lifecycle rules for `lifecycle.yml` and `beta.yml`. `classify <base> <head>` prints `playtest=true|false` (an add-on's `packs/` or `src/` changed) and `labels=[...]` (`kind:*`, `addon:*`). `state` (env `ACTION`, `LABEL`, `DRAFT`, `LABELS`, `PLAYTEST`) prints the playtest labels to add and remove and whether the `playtest` check passes |
| `pr-comment.mjs` | `node tools/pr-comment.mjs <marker> <file.md>` (env `GH_TOKEN`, `REPO`, `PR`): creates or updates the one PR comment carrying `<!-- mcmods:<marker> -->`, so each push updates it instead of adding another. Used for the Beta and GameTests comments |
| `nbt.mjs` | Little-endian NBT read/write (Bedrock `level.dat` with its 8-byte header, `.mcstructure`); round-trips byte for byte |
| `version.mjs` | `npm run version:set -- <patch\|minor\|major\|x.y.z>`: sets the version in `package.json`, `package-lock.json` and every manifest (header, modules, BP->RP dependency); keeps each file's formatting; never touches `@minecraft/server` |
| `test/` | Tests for these tools (`npm test`, Node's built-in runner): `changelog` (format, release step, PR rules), `xref` and `checkJson` against a small fixture add-on built in a temp folder, `size` (variant counting, budgets) on the fixture, `package` (normal and `--beta`) on the real Starter-Addon (needs `npm run build` first), `beta` (tag names), `changes` and `lifecycle` (PR kinds, playtest states), `gametest-report` (the markdown report), `souls-weapons` (every Souls RNG weapon has one recipe with its power item, unlocked by it), `cooper-city-blueprints` (the Cooper City Town build kit blueprints against the real packs; needs `npm run build`). CI runs them in the `test` job |
| `deploy.mjs` | Replaces `<Addon>-BP` / `<Addon>-RP` in Minecraft's `development_*_packs` with `packs/BP` (+ `build/` as `scripts/`) and `packs/RP`. Skips `.md` files |

## How to use

- Usually via `npm run build` / `npm run deploy` in the repo root; add names after `--` to limit.
- `MOJANG_DIR` overrides the target `com.mojang` folder (e.g. for Minecraft Preview; untested).
- Deploy only ever deletes the `<Addon>-BP`/`-RP` folders it owns. Keep it that way.
- Agents: run `deploy.mjs` from the user's Terminal panel, not the agent shell (see `../AGENTS.md`).
- `package.mjs` assembles packs exactly like `deploy.mjs` (BP minus `.md` + `build/` as `scripts/`, RP minus `.md`). Change both together.
- `package.mjs` only writes into its output folder; it never deletes. Stale `.mcaddon` files from an earlier run stay in `dist/` until removed by hand.

## Related

- `../../../04-Reference/Minecraft-Bedrock/testing-and-debugging.md`
- `../../../04-Reference/Minecraft-Bedrock/sharing-and-devices.md` — `.mcaddon` format and the iPad
- `../.github/workflows/` — CI and release run these scripts
