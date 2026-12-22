# Minecraft-Mods/tools/test

**What:** Tests for the scripts in `../` (`npm test`, Node's built-in test runner, no extra packages).
**Why:** The checks guard every PR and release; these tests make sure the checks themselves still catch what they should.

## Contents

| File | What |
|---|---|
| `fixture.mjs` | Builds a small valid add-on (`Test-Addon`, namespace `tst:`) in a temp folder; tests break one thing in it |
| `xref.test.mjs` | Each kind of broken reference `xref.mjs` should report, plus what it should allow (vanilla IDs, listed game textures) |
| `changelog.test.mjs` | Changelog format rules, the release step on temp changelogs (output still passes the format check), PR title / changelog-entry / one-add-on rules |
| `check.test.mjs` | Strict JSON: trailing commas, comments, broken files rejected; a BOM allowed |
| `package.test.mjs` | Packages the real Starter-Addon twice into temp folders: all files written, packs and compiled script inside, no `.md`, byte-identical output; then `--preview`: only `-Preview` files and notes, new uuids, preview version, `[Preview]` name, BP depends on the preview RP. Skipped if `Starter-Addon/build/` is missing |
| `changes.test.mjs` | Which changes skip the CI code jobs (docs only) and which don't (changelogs, code, workflows) |
| `nbt.test.mjs` | NBT write/read round trip, `level.dat` header |
| `preview.test.mjs` | Branch name -> preview release tag (must match `preview.yml`) |

## How to use

- `npm run build`, then `npm test` in the repo root. CI does the same in the `test` job of `ci.yml`.
- New check in a tool: add a fixture file or field for it in `fixture.mjs` and a test that breaks it.
- Tests write only to the system temp folder and remove what they create.

## Related

- `../AGENTS.md` (the tools), `../../.github/workflows/ci.yml`
