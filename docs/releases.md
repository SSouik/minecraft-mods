# Package, release and beta builds

The short version is in `../AGENTS.md` under "Package and release"; how a PR gets here: `pr-lifecycle.md`.

Consoles (Nintendo Switch 2, Xbox, PlayStation) can't import these files; they join a Realm or a hosted world instead: `../../../04-Reference/Minecraft-Bedrock/switch-and-consoles.md`.

Releases are GitHub releases of this (public) repo, `SSouik/minecraft-mods`, holding the `.mcaddon` files. The iPad bookmarks
**https://github.com/SSouik/minecraft-mods/releases/latest/download/Family-Mods.mcaddon** (always the newest release).
Until v0.0.1 they went to a separate repo, `SSouik/minecraft-mods-releases` (needed while this repo was private; archived after the first release here, its old downloads keep working). Since 2026-12-22 the workflows use GitHub's built-in token: no personal token or secret to look after.

## Versioning: one version for everything

- The version lives in `package.json` (`"version"`). Every add-on's BP and RP `header.version`, every module `version` and the BP's dependency on its RP all equal it as `[x, y, z]`. `npm run package` (and CI) fail if any differ. The `@minecraft/server` dependency `"2.12.0"` is the API version, not ours; never change it with the pack version.
- Change it only with `npm run version:set -- <patch|minor|major|x.y.z>`.
- **patch** (0.0.1 -> 0.0.2): fixes and tweaks (numbers, textures, bug fixes).
- **minor** (0.0.x -> 0.1.0): a new add-on or new items, blocks, powers.
- **major** (0.x -> 1.0.0): breaking changes, e.g. an item, block or add-on removed (worlds lose it).
- Tags are exactly `v` + the version (`v0.0.2`). The release workflow refuses a tag that doesn't match `package.json`, and a version that isn't higher than the last release.
- Why bump at all: Minecraft only replaces an installed pack (same uuid) when the new `header.version` is higher. A pack with an unchanged version won't update on the iPad.
- `versions.json` in each release records the version and, per add-on, BP/RP uuids and a content hash (pack version numbers and line endings ignored). The next release compares hashes to mark each add-on new / changed / unchanged in its notes.

## Release steps (the Release button, since 2026-12-22)

1. **Samuel** (or an agent, only when Samuel asks in chat): GitHub -> Actions -> **Start a release** -> Run workflow on `main`. Version `auto` takes the suggestion (`node tools/changelog.mjs suggest`: any Removed -> major, any Added -> minor, else patch); or type `patch` / `minor` / `major` / `x.y.z`. Works from the phone.
2. The workflow (`release-start.yml`) makes branch `release/v<version>` off `main`: `npm run version:set`, `npm run changelog:release` (folds `changes/*.md` in), `npm run check`; then opens the PR **`Release: v<version>`** with the release notes, labelled `needs-playtest`, and starts its CI checks and a **beta** of the whole release.
3. Samuel installs that beta on the iPad, tries it in a test world, approves with **`playtest-ok`** plus a GitHub **review approval** (Files changed -> Review changes -> Approve), and merges (or turns on auto-merge). An agent may add the label, the review (`gh pr review <n> --approve`) and merge only when Samuel tells it to in chat. Wrong version: close the PR, delete the branch, run the button again with a version.
   - **Why the review:** the ruleset asks for one extra approving review on a PR whose commits the bot made ("unattributed changes"), on top of its 0 required reviews; without it the PR stays BLOCKED with every check green (v1.0.0, 2026-12-25).
   - **Held runs:** GitHub holds the PR's own `pull_request` runs (CI, PR, PR lifecycle, Beta) as "action_required" because the bot opened it, and the ruleset reads that held CI run. The workflow approves them itself (step "Approve the PR's held runs"); if its summary warns it couldn't, open the PR and press **Approve and run**, or `gh api -X POST repos/SSouik/minecraft-mods/actions/runs/<id>/approve`.
4. The merge publishes it (`release.yml`, on the push to `main`): build, package, the GitHub release with its tag `v<version>` on the merge commit. Watch it under Actions -> **Release**.

By hand (if Actions can't open the PR): the same steps in a worktree on `release/v<version>`, PR titled `Release: v<version>`; merging it publishes the same way. Pushing a tag `v<version>` by hand still works too.

CI only sees add-ons **merged into `main`**; anything untested and uncommitted is not released. A manual "Run workflow" of **Release** is a dry run: it builds and packages and attaches the files to the run, no release (it still fails if the version wasn't bumped since the last release).

Agents never create tags, releases, tokens or secrets, never run **Start a release** and never merge a Release PR, unless the user asks in chat for that step. Beta builds (below) are the exception.

## Beta builds: try a branch on a phone or iPad (since 2026-12-21)

**Why:** to play a change on another device before it is merged or released, without a version bump or an official release.

- **How:** push the branch, then `npm run beta` in its worktree (or Actions -> **Beta** -> Run workflow -> pick the branch, or add the label **`beta`** to its PR: then every push to the PR republishes). PRs that change an add-on's `packs/` or `src/` get a beta on every push automatically, with a **Beta** comment on the PR holding the link (`lifecycle.yml` / `beta.yml`, since 2026-12-22). The workflow (`beta.yml`) checks and builds the branch, packages it with `package.mjs --beta`, and publishes the **pre-release** `beta-<branch>` (e.g. `beta-souls-rng-wind-glaive`) in this repo, replacing that branch's last beta (it shows on the Releases page as a pre-release).
- **Link for the device:** `https://github.com/SSouik/minecraft-mods/releases/download/beta-<branch>/Family-Mods-Beta.mcaddon` (single add-ons on the release page). The run summary and `npm run beta` print it. Open it on the device, open the file with Minecraft.
- **Separate packs:** every beta pack has its own uuid (derived from the real one, so it stays the same for every beta), a **`[Beta]`** name and the build time as version (`[YYYY, MMDD, HHMM]`, UTC). So a beta never blocks or replaces the released pack, and each new beta updates the last one on the device. Turn on the [Beta] packs in a **test world**, not together with the released pack of the same add-on (same items twice). What a pack saves in a world (e.g. a rolled power) may not carry over between beta and released packs.
- **Ephemeral:** deleted when the PR closes (merged or not), and every day any beta older than 7 days. They are pre-releases, so `releases/latest` (the bookmarked iPad link) still means the newest real release. To clear them by hand: Actions -> **Delete betas** (`beta-delete.yml`; `all`, or one branch name).
- **Called previews until 2026-12-22:** same thing, renamed. Beta packs keep the preview pack ids, so importing a beta replaces an old `[Preview]` pack on the device; old `preview-*` releases are cleaned up like betas.
- **Agents** may publish betas without asking each time when the user wants to try a branch on a device ("put it on my iPad"); tell the user the link and which branch and commit it is. Only pushed commits are built. Public like the releases.

## Setup

Nothing to set up: `release.yml` and `beta.yml` write releases with GitHub's built-in token (`contents: write`). The repo setting "Allow GitHub Actions to create and approve pull requests" must stay on for the Release button.

## Known issue: old Cooper City worlds after the room split

Cooper City Core has the same pack uuid as the old Furniture / Cooper City pack (v0.0.1), so a world that used it gets Core after the update, but **not** the room packs: every `furn:` block turns into a brown "unknown" placeholder (the blocks are kept). Fix per world: Edit -> Behavior Packs -> activate the Cooper City rooms (Kitchen, Living Room, Bathroom, Bedroom, Game Room, Building); everything comes back. Seen on the PC 2026-12-22; the release notes carry the same tip (`changes/docs-cooper-city-upgrade-tip.md`). On the PC, also make sure the old `Cooper-City-BP` / `-RP` dev copies are gone: with them present the game loads the old pack instead of Core.

## Known issue: old Fish Weapons packs on the iPad

Fish Weapons was taken out of Family Mods on 2026-12-22 (kept locally for a future Fisherman add-on). Imports never remove packs, so the iPad keeps its old Fish Weapons packs (v0.0.1 or the hand-made 1.0.0) until they are deleted: Minecraft **Settings > Storage**, delete the Fish Weapons packs. The release notes carry the same tip.
