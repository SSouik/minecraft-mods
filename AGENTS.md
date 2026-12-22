# 02-Projects/Minecraft-Mods

**What:** Minecraft **Bedrock Edition** add-ons Samuel makes to play with his kids. **One git repo for all add-ons** (this folder), one subfolder per add-on, shared build and deploy tooling.
**Why:** Custom items, mobs and gameplay for family worlds: the PC hosts, the kids play on an iPad. One repo keeps every add-on, its history and the tools in one place.

Claude acts as the **Minecraft manager** here: owns the add-ons, the workflow and the reference docs, and keeps them current.

## Contents

| Path | What | Status |
|---|---|---|
| `Starter-Addon/` | Leap Wand (`starter:`): the template for new add-ons | Works in game (2026-12-20) |
| `Fish-Weapons/` | Five fish weapons with powers (`fishy:`), made with the kids | Converted to TypeScript 2026-12-20; needs an in-game retest |
| `Ninja-Pack/` | Ninja outfit (hood, gi, pants, tabi; full set gives speed and jump) plus kunai and katanas in ink, poison, fire and ice (`ninja:`); textures from `art/make-textures.mjs` | Works in game (2026-12-20) |
| `Cooper-City-Core/` | Cooper City Core (was Cooper City until the room split 2026-12-21, before that Furniture): the shared heart of the Cooper City add-ons, **no blocks of its own** since every room was split off (2026-12-21). It has the one script that runs every `furn:` block in every room (sit, open / close, switch on, multi-block TVs, fridges, beds, wardrobes, doors, fireplaces and chimneys, water, gadgets), the seat entity, particles, every block texture and the art generators (`art/`: models, textures, `move-to-room.mjs`). Every room add-on depends on it | Works in game (2026-12-20), including the bathroom, corner sofas and the 16 colours; cabinet finishes and wall cabinet work in game; multi-block TVs work in game; lights, fridges, the 2026-12-21 variants and the kitchen work in game (2026-12-21); bar stools, small appliances, decor and utensils work in game (2026-12-21); bathroom accessories, towels, plants and spa work in game (2026-12-21); gaming gear works in game (2026-12-21); living room decor works in game (2026-12-21); bedroom works in game (2026-12-21); fireplaces work in game (2026-12-21); bricks and roofs work in game (2026-12-21); windows work in game (2026-12-21); front doors work in game (2026-12-21); kitchen cabinets work in game (2026-12-21); split into Core + Kitchen 2026-12-21, works in game (2026-12-21); every room split off 2026-12-21, works in game (2026-12-21) |
| `Cooper-City-Kitchen/` | Cooper City Kitchen (2026-12-21, split out of Cooper City): the kitchen and dining room, 159 `furn:` blocks: dining tables and chairs in 9 finishes, fridges (2 high, 7 colours), stoves, cooktop cabinets, kitchen base cabinets in 8 finishes x 5 countertops, dishwashers, microwaves, kitchen and outdoor garbage cans, bar stools, working coffee machine, toaster and blender, counter decor and utensils. No script: needs Cooper City Core (BP dependency) | Works in game after the split (2026-12-21) |
| `Cooper-City-Living-Room/` | Cooper City Living Room (2026-12-21, split out of Cooper City Core): the living room, 162 `furn:` blocks: TVs in 4 sizes (on a stand, on the wall, from the ceiling), couches and arm chairs in 16 colours (couches join into rows and L / U corner sofas), lights (pendant, ceiling, chandelier, sconce), coffee tables, lamps, house plants, indoor trees, flowers, pillows and blankets that sit on couches and coffee tables, fireplaces and wood stove you light and cook on, and roof chimneys the smoke comes out of. No script: needs Cooper City Core (BP dependency) | Split 2026-12-21; works in game (2026-12-21) |
| `Cooper-City-Bathroom/` | Cooper City Bathroom (2026-12-21, split out of Cooper City Core): the bathroom, 94 `furn:` blocks: toilets that flush, sinks, bathtubs and showers in several styles and colours, shower tray and glass, bathroom, wall and mirror cabinets in 8 finishes, a frosted bathroom window, toilet paper holders, towels and bath mats, bathroom accessories and spa pieces. No script: needs Cooper City Core (BP dependency) | Split 2026-12-21; works in game (2026-12-21) |
| `Cooper-City-Bedroom/` | Cooper City Bedroom (2026-12-21, split out of Cooper City Core): the bedroom, 46 `furn:` blocks: single and double beds in 8 colours and bunk beds, 2 blocks long, that you can sleep in; nightstands and dressers in the 8 cabinet finishes; 2-high wardrobes; clothes racks. No script: needs Cooper City Core (BP dependency) | Split 2026-12-21; works in game (2026-12-21) |
| `Cooper-City-Game-Room/` | Cooper City Game Room (2026-12-21, split out of Cooper City Core): the game room, 55 `furn:` blocks: gaming PCs, gaming laptops and desks, game, handheld and retro consoles, 2-high arcade machines, phones and tablets, gaming chairs, headsets and controllers, all generic and in several colours; screens switch on. No script: needs Cooper City Core (BP dependency) | Split 2026-12-21; works in game (2026-12-21) |
| `Cooper-City-Building/` | Cooper City Building (2026-12-21, split out of Cooper City Core): the building parts, 26 `furn:` blocks: fieldstone, red brick and white brick blocks, stairs and shingled roofs to match the fireplaces; windows in white vinyl, wood and black metal (1x1, tall, sliding, picture); front doors in red, white, sage, oak and modern black. No script: needs Cooper City Core (BP dependency) | Split 2026-12-21; works in game (2026-12-21) |
| `Souls-RNG/` | Souls RNG (named by the kids; was Aura RNG, before that Elemental Powers): elemental super powers (`elem:`). Fourteen powers: Fire, Ice, Wind, Poison, Lightning, Water, Earth, Nature, Light, Shadow, Lava, Crystal, Void, Soul. Each: hold for a stream, sneak + use for a special (balls; wind's ball drops a tornado that pulls mobs in, spins them up and flings them out; lightning strikes where you look, earth raises stone pillars, light flashes around you, shadow's orb opens a black hole that pulls mobs in and collapses, lava erupts from the ground where you look, crystal's ball roots and cages mobs, void teleports: blink where you look or swap places with a mob, no fall damage; soul's stream drains health back and its special sends spirit wolves that hunt mobs), hold jump to fly (Shadow: invisible while flying), a landing splash in the element's look, a trail. Weapons that give the same powers as the power item and hit like a sword: the Fire Sword (`elem:fire_sword`, a gladius) the Icicle Spear (`elem:ice_spear`, a 3D held model like the trident) and the Wind Glaive (`elem:wind_glaive`, a staff glaive whose hits blow mobs back) so far. Wind is the flying expert: no fall damage, Jump Boost II, elytra-style gliding (let go of jump in the air, look down to dive, sneak to stop) and faster flying. Fourteen matching hooded capes (`elem:<element>_cape`, helmet slot since 2026-12-20; small fly/trail bonus with the matching power). Armour per element: `elem:<element>_chestplate`, `_pants`, `_boots` (iron-like; full set of the held power = Resistance I). Hoods draw glowing eyes in the colour of the held power. Optional block effects (world setting `blockeffects`, off by default): fire lights fires and melts snow/ice, ice makes frosted ice, poison leaves `elem:slime_puddle` blocks that dry up, wind blows plants and snow away, lightning makes glass, water cools lava, earth raises `elem:earth_pillar` blocks that crumble, nature grows plants and crops, light leaves invisible glowing `elem:light_spot` blocks that fade, the black hole tears up plants and snow, lava leaves glowing `elem:magma_pool` blocks that cool, crystal builds `elem:crystal_cage` blocks around rooted mobs that shatter and grows amethyst on stone, void blinks leave linked `elem:warp_pad` pairs that teleport players and pets, soul turns sand into soul sand and lights soul fire | Powers work in game (2026-12-20); capes work in game too (2026-12-20); helmet-slot move, armour, eyes and `/elem:suit` work in game (2026-12-21); `/elem:settings` world switches and block effects (fire, plants burning, ice, slime) work in game (2026-12-21); Earth, Nature and Light (added 2026-12-21) work in game (2026-12-21); Shadow, Lava and Crystal (added 2026-12-21) work in game (2026-12-21); Void (added 2026-12-21) works in game (2026-12-21); landing splashes and the wind tornado work in game (2026-12-21); Soul (added 2026-12-21) works in game (2026-12-21); the Fire Sword works in game (2026-12-21); Ice reworked to ice instead of snow (icicle throw), works in game (2026-12-21); the Icicle Spear works in game (2026-12-21); Wind's flying perks and the Wind Glaive work in game (2026-12-21) |
| `gametest/` | In-game automated tests (GameTest framework) for every add-on, run headless on a Bedrock Dedicated Server: `npm run gametest`. Not an add-on (no `packs/BP/`), never packaged; uses the beta `@minecraft/server-gametest`, so test servers only | Working (2026-12-21): content of all add-ons, Wind Glaive knockback, Wind no fall damage, every Cooper City behaviour a script can see (multi-block pieces, couches, bath, beds, cooking, gadgets) |
| `tools/` | Shared `build.mjs`, `deploy.mjs`, `package.mjs`, `version.mjs`, `check.mjs`, `xref.mjs`, `changelog.mjs` (find add-ons automatically) | |
| `.github/workflows/` | CI (`ci.yml`), PR conventions (`pr.yml`), PR labels and the playtest check (`lifecycle.yml`), the Release button (`release-start.yml`), the release to the public repo (`release.yml`) and preview builds for devices (`preview.yml`) | Working: CI passes; v0.0.1 released 2026-12-20 |
| `changes/` | Changelog entries waiting for the next release, one file per PR (`changes/<branch>.md`); folded into the changelogs at release. See its AGENTS.md | |
| `CHANGELOG.md` | The **Family Mods** (bundle) changelog: bundle news in `## Unreleased`, and per release one section with a `###` group per add-on, assembled from the add-ons' own `CHANGELOG.md` files. See "Commits, PR titles and changelogs" | |
| `package.json` | Shared dev dependencies (`typescript`, `@minecraft/server` types), npm scripts, and **the one version of every add-on** | |
| `tsconfig.base.json` | Compiler settings every add-on's `tsconfig.json` extends | |

An add-on is any top-level folder containing `packs/BP/manifest.json`.

## Cooper City bundle (plan agreed 2026-12-21)

Pretend-life add-ons for the kids (furniture, decorating, cooking, driving, role play), each its own add-on named **Cooper City <part>**, all in Family Mods and each its own download. All `furn:` blocks keep their IDs wherever they live, so placed blocks survive moves between add-ons.

| Add-on | What | Status |
|---|---|---|
| `Cooper-City-Core/` | The one script (every `furn:` block behaviour), the seat entity, particles, every block texture, the art generators; no blocks of its own | Every room split off 2026-12-21 (rules: "Rooms" in its AGENTS.md); new blocks are generated here, then moved to their room |
| `Cooper-City-Kitchen/` | Kitchen and dining room | Split off 2026-12-21 |
| `Cooper-City-Living-Room/` | TVs, couches, arm chairs, coffee tables, lamps, lights, house plants, trees, flowers, pillows, fireplaces and chimneys | Split off 2026-12-21 |
| `Cooper-City-Bathroom/` | Toilets, sinks, showers, bathtubs, bathroom cabinets, accessories, towels, spa | Split off 2026-12-21 |
| `Cooper-City-Bedroom/` | Beds, nightstands, dressers, wardrobes, clothes racks | Split off 2026-12-21 |
| `Cooper-City-Game-Room/` | Gaming PCs, laptops, desks, consoles, arcade machines, phones and tablets, gaming chairs, headsets, controllers | Split off 2026-12-21 |
| `Cooper-City-Building/` | Bricks, stairs, roofs, windows, front doors; later floors, walls, garage doors, fences | Split off 2026-12-21 |
| Cooper City Food | Foods and ingredients, cooking on the kitchen's stoves / ovens / microwaves, plates and trays | Planned after the room split; builds on Kitchen |
| Cooper City Cars | Rideable, steerable cars in colours (police, fire truck, ice cream truck, bus), car key, horn, petrol pump | Planned; prototype one car first |
| Cooper City Town | Roads, lane lines, crosswalks, traffic lights, street lamps, signs, shop counters, shelves, cash register | Planned |
| Cooper City Life | Cooper Coins, ATM, shops that sell, a phone with simple apps (needs `@minecraft/server-ui`, check its stable version first), townspeople, pets | Planned |
| Cooper City world | A ready-made furnished town as a world template for the iPad; maybe building kits | Planned |

- Split before the v1.0.0 Christmas release, so the iPad starts with the final set of packs (done 2026-12-21: Core plus six rooms).
- Keep every add-on within the size budgets (`npm run size`); they all load together in a Cooper City world.
- Optional texture pack (roads, paintings, logos) stays separate so it never changes other worlds.

## Platform facts

- Bedrock only. Not Java Edition: no JDK, Fabric, Forge, NeoForge.
- PC: Minecraft for Windows 1.26.71 (Preview 1.27.22 also installed). Kids: iPad.
- Script API: `@minecraft/server` **2.12.0 stable** for every add-on. No beta APIs in anything the kids play (the test pack in `gametest/` is the only beta user, and it only runs on test servers). `min_engine_version` 1.26.70.
- API types on disk: `node_modules/@minecraft/server/index.d.ts` (this folder). Verify API names there, not from memory.
- Reference docs: `../../04-Reference/Minecraft-Bedrock/` (start with its AGENTS.md).

## Commands (run in this folder)

| Command | Does |
|---|---|
| `npm install` | First time / after cloning: installs TypeScript and API types |
| `npm run build` | Type-check and compile every add-on's `src/` to its `build/` |
| `npm run build -- Fish-Weapons` | Just one add-on (any list of folder names works) |
| `npm run deploy` | Build, then copy every add-on to Minecraft's development folders as `<Addon>-BP` / `<Addon>-RP` |
| `npm run deploy -- Starter-Addon` | Build all, deploy just one |
| `npm run check` | Strict JSON parse of every `.json` under each add-on's `packs/`, then the cross-reference check (`tools/xref.mjs`: missing items, textures, models, translations). CI runs it on every PR |
| `npm run size` | Size report per add-on (blocks, block variants, ticking blocks, items, entities, model cubes, textures, files) and for all together, with budgets; over budget is a warning (also on the PR in CI), never a failure. `npm run check` prints it too. Budgets and why: `tools/size.mjs`; keep each add-on under them, split or slim it instead |
| `npm test` | Run the tool tests in `tools/test/` (run `npm run build` first). CI runs them on every PR |
| `npm run gametest` | Build everything and run the GameTests in `gametest/` on a Bedrock Dedicated Server (downloaded once, no game window): items, blocks and entities load; behaviour tests with simulated players. Prints pass/fail per test and measured numbers. CI runs it on every PR (job `gametest`). See `gametest/AGENTS.md` |
| `npm run package` | Build, check JSON and manifest versions, write `dist/<Addon>.mcaddon`, `dist/Family-Mods.mcaddon`, `dist/versions.json`, `dist/release-notes.md` |
| `npm run package -- Ninja-Pack --out C:\temp\x` | Just some add-ons, other output folder |
| `npm run package -- --check-against <url-or-file>` | Also fail unless the version is higher than that previous `versions.json` (what the release does) |
| `npm run preview` | Put the current branch on a phone or iPad without a release: runs the Preview workflow on GitHub for the pushed branch, waits, prints the download link (see "Preview builds"). `npm run preview -- <branch>` for another branch |
| `npm run version:set -- patch` | Set the repo version (`patch`, `minor`, `major` or `x.y.z`) in `package.json`, `package-lock.json` and every manifest |
| `npm run changelog:release` | Fold `changes/*.md` in, move every `## Unreleased` into a `## <version> - <today>` section (version from `package.json`) and build the Family Mods section in the root `CHANGELOG.md`. The Release button runs it |
| `node tools/changelog.mjs suggest` | The next version from what's waiting (any Removed -> major, any Added -> minor, else patch), and why |
| `node tools/changelog.mjs notes 1.0.0` | Print a release's Family Mods section (what the release notes show) |

**Agents: run the deploy copy in the user's Terminal panel** (`run_in_terminal`), e.g. after building:
`& 'C:\Program Files\nodejs\node.exe' '<repo>\tools\deploy.mjs'` (`<repo>` = this folder or the worktree's full path)
Copies made from the agent's own shell into `%APPDATA%` may be invisible to the game.

## Package and release

Consoles (Nintendo Switch 2, Xbox, PlayStation) can't import these files; they join a Realm or a hosted world instead: `../../04-Reference/Minecraft-Bedrock/switch-and-consoles.md`.

Releases go to the **public** repo `SSouik/minecraft-mods-releases` as `.mcaddon` files; no code goes there. The iPad bookmarks
**https://github.com/SSouik/minecraft-mods-releases/releases/latest/download/Family-Mods.mcaddon** (always the newest release).

### Versioning: one version for everything

- The version lives in `package.json` (`"version"`). Every add-on's BP and RP `header.version`, every module `version` and the BP's dependency on its RP all equal it as `[x, y, z]`. `npm run package` (and CI) fail if any differ. The `@minecraft/server` dependency `"2.12.0"` is the API version, not ours; never change it with the pack version.
- Change it only with `npm run version:set -- <patch|minor|major|x.y.z>`.
- **patch** (0.0.1 -> 0.0.2): fixes and tweaks (numbers, textures, bug fixes).
- **minor** (0.0.x -> 0.1.0): a new add-on or new items, blocks, powers.
- **major** (0.x -> 1.0.0): breaking changes, e.g. an item, block or add-on removed (worlds lose it).
- Tags are exactly `v` + the version (`v0.0.2`). The release workflow refuses a tag that doesn't match `package.json`, and a version that isn't higher than the last release.
- Why bump at all: Minecraft only replaces an installed pack (same uuid) when the new `header.version` is higher. A pack with an unchanged version won't update on the iPad.
- `versions.json` in each release records the version and, per add-on, BP/RP uuids and a content hash (pack version numbers and line endings ignored). The next release compares hashes to mark each add-on new / changed / unchanged in its notes.

### Release steps (the Release button, since 2026-12-22)

1. **Samuel** (or an agent, only when Samuel asks in chat): GitHub -> Actions -> **Start a release** -> Run workflow on `main`. Version `auto` takes the suggestion (`node tools/changelog.mjs suggest`: any Removed -> major, any Added -> minor, else patch); or type `patch` / `minor` / `major` / `x.y.z`. Works from the phone.
2. The workflow (`release-start.yml`) makes branch `release/v<version>` off `main`: `npm run version:set`, `npm run changelog:release` (folds `changes/*.md` in), `npm run check`; then opens the PR **`Release: v<version>`** with the release notes, labelled `needs-playtest`, and starts its CI checks and a **preview** of the whole release.
3. Samuel installs that preview on the iPad, tries it in a test world, adds **`playtest-ok`** and merges (or turns on auto-merge). Wrong version: close the PR, delete the branch, run the button again with a version.
4. The merge publishes it (`release.yml`, on the push to `main`): build, package, the GitHub release in `SSouik/minecraft-mods-releases`, then the tag `v<version>` on the merge commit. Watch it under Actions -> **Release**.

By hand (if Actions can't open the PR): the same steps in a worktree on `release/v<version>`, PR titled `Release: v<version>`; merging it publishes the same way. Pushing a tag `v<version>` by hand still works too.

CI only sees add-ons **merged into `main`**; anything untested and uncommitted is not released. A manual "Run workflow" of **Release** is a dry run: it builds and packages and attaches the files to the run, no release (it still fails if the version wasn't bumped since the last release).

Agents never create tags, releases, tokens or secrets, never run **Start a release** and never merge a Release PR, unless the user asks in chat for that step. Preview builds (below) are the exception.

### Preview builds: try a branch on a phone or iPad (since 2026-12-21)

**Why:** to play a change on another device before it is merged or released, without a version bump or an official release.

- **How:** push the branch, then `npm run preview` in its worktree (or Actions -> **Preview** -> Run workflow -> pick the branch, or add the label **`preview`** to its PR: then every push to the PR republishes). PRs that change an add-on's `packs/` or `src/` get a preview on every push automatically, with a **Preview** comment on the PR holding the link (`lifecycle.yml` / `preview.yml`, since 2026-12-22). The workflow (`preview.yml`) checks and builds the branch, packages it with `package.mjs --preview`, and publishes the **pre-release** `preview-<branch>` (e.g. `preview-souls-rng-wind-glaive`) in `SSouik/minecraft-mods-releases`, replacing that branch's last preview.
- **Link for the device:** `https://github.com/SSouik/minecraft-mods-releases/releases/download/preview-<branch>/Family-Mods-Preview.mcaddon` (single add-ons on the release page). The run summary and `npm run preview` print it. Open it on the device, open the file with Minecraft.
- **Separate packs:** every preview pack has its own uuid (derived from the real one, so it stays the same for every preview), a **`[Preview]`** name and the build time as version (`[YYYY, MMDD, HHMM]`, UTC). So a preview never blocks or replaces the released pack, and each new preview updates the last one on the device. Turn on the [Preview] packs in a **test world**, not together with the released pack of the same add-on (same items twice). What a pack saves in a world (e.g. a rolled power) may not carry over between preview and released packs.
- **Ephemeral:** deleted when the PR closes (merged or not), and every day any preview older than 7 days. They are pre-releases, so `releases/latest` (the bookmarked iPad link) still means the newest real release.
- **Agents** may publish previews without asking each time when the user wants to try a branch on a device ("put it on my iPad"); tell the user the link and which branch and commit it is. Only pushed commits are built. Still public like the releases: only built `.mcaddon` files go there.

### One-time setup (user only; agents never see or handle the token)

1. github.com -> Settings -> Developer settings -> Personal access tokens -> **Fine-grained tokens** -> Generate new token.
2. Resource owner `SSouik`; Repository access: **Only select repositories** -> `SSouik/minecraft-mods-releases`; Permissions -> Repository -> **Contents: Read and write** (Metadata: read-only is added automatically). Pick an expiry; note it.
3. In a terminal: `gh secret set RELEASES_TOKEN --repo SSouik/minecraft-mods` and paste the token when prompted.
4. When the token expires, the release fails at "Release token must exist" or at "Create release"; make a new one and repeat step 3.

### Known issue: Fish Weapons on the iPad

The iPad may still have the old hand-made Fish Weapons 1.0.0 (`Fish-Weapons/dist/`), which has the same pack uuid. Version 0.0.x counts as **older**, so importing won't replace it. Fix on the iPad: Minecraft **Settings > Storage**, delete the old Fish Weapons packs, then import `Family-Mods.mcaddon` again. The release notes carry the same tip.

## Ways of working

### Add-on layout (every add-on)

```
<Addon-Name>/
  AGENTS.md  README.md  tsconfig.json   (extends ../tsconfig.base.json)
  src/main.ts                           script entry, tunables at the top
  packs/BP/  manifest.json, items/, recipes/, ...   (scripts/ is added at deploy)
  packs/RP/  manifest.json, textures/, texts/
  build/  dist/                         generated, git-ignored
```

### New add-on

1. Copy `Starter-Addon/` to `<Addon-Name>/` (skip `build/`). Folder name: `Title-Case-With-Dashes`; it becomes the deployed pack name, and with dashes as spaces it is the add-on's name everywhere else (PR titles, changelogs, release notes).
1. Replace the copied `CHANGELOG.md` with `# <Name> changelog`, a one-line description and download link, and an empty `## Unreleased`. Add a change file `changes/<branch>.md` starting `# Family Mods` with `### Added` / `- <Name>, a new add-on: <what it does>` (PR scope `Family Mods`).
2. New UUIDs for every header and module (`[guid]::NewGuid()`); the RP header uuid also goes in the BP `dependencies`.
3. Pick a namespace (short, lowercase) and replace `starter:` everywhere.
4. Update names/descriptions in both manifests, README, AGENTS.md and every sub-folder AGENTS.md.
5. `npm run build`, `npm run gametest` (its items, blocks and entities are checked automatically; add `gametest/src/<addon>.ts` for its behaviour), deploy, test in game, commit (`Add <Addon> add-on`) on its own branch and PR (see Branches, worktrees and PR stacks).
6. Add a row to the Contents table above.

### Commits, PR titles and changelogs (since 2026-12-21)

**One name per add-on, everywhere:** the folder name with dashes as spaces. `Cooper-City-Kitchen/` is **Cooper City Kitchen** in PR titles, commits, changelogs and release notes; its download is `Cooper-City-Kitchen.mcaddon`.

**PR titles and commits:** `<Scope>: <summary>`. Squash merges make the PR title the one commit on `main`, so `git log` reads per add-on and CI checks it (`pr.yml`).

| Scope | For | Example |
|---|---|---|
| `<Add-on name>` | Anything in one add-on's folder | `Cooper City Kitchen: kitchen islands`, `Souls RNG: faster wind glide` |
| `Family Mods` | The bundle itself: an add-on added, removed or renamed, or a change to several add-ons at once | `Family Mods: remove Ink Kunai` |
| `Tools` / `CI` / `Docs` | `tools/`, `.github/`, docs only | `Tools: changelog check` |
| `Release` | The release PR, exactly `Release: v<version>` | `Release: v1.0.0` |

Summary: short (whole title 72 characters at most), no full stop, says what changes for players when it's an add-on ("add the Wind Glaive", "Ice is about ice instead of snow"). One add-on per PR; a change to two add-ons is two PRs, or `Family Mods`.

**Changelogs:** every add-on has `<Addon>/CHANGELOG.md`; the root `CHANGELOG.md` is Family Mods. Same shape everywhere (`tools/changelog.mjs` checks it in `npm run check`). PRs don't edit them: they add a **change file** (below), and the release folds those in:

```
# Cooper City Kitchen changelog

<one line: what it is, and its download link>

## Unreleased

### Added
- Kitchen islands in the 8 finishes.

### Changed
### Fixed
### Removed          (only the categories you need, in this order)

## 1.0.0 - 2026-12-24
...                  (released sections, newest first)
```

- **Every PR that changes an add-on's `packs/` or `src/` adds a change file** `changes/<branch with / as ->.md` (since 2026-12-22; CI fails otherwise): first line `# <Add-on name>`, then `### Added` / `Changed` / `Fixed` / `Removed` with `- ` lines. One file per PR, so parallel PRs never conflict. Write for the players (the kids read the release notes): what they'll see or can do, not file names. The category also sets the next version (Removed -> major, Added -> minor, else patch). Changes players can't notice (a refactor, a texture tidy-up): label the PR `no-changelog` instead. Details: `changes/AGENTS.md`. (An entry under the add-on's `## Unreleased` still counts, for PRs opened before change files.)
- Bundle news (an add-on added, removed or renamed) is a change file starting `# Family Mods`.
- Nobody writes version sections by hand: `npm run changelog:release` makes them at release time. The root file then gets `## <version> - <date>` with a `### <Add-on name>` group per add-on that changed (categories become `####`), and that section is the "What's new" of the GitHub release.

**Releases:** one bundle release per version on `SSouik/minecraft-mods-releases` (all add-ons share the version). Its notes list every add-on with two links: this version's `<Addon>.mcaddon`, and the always-newest `https://github.com/SSouik/minecraft-mods-releases/releases/latest/download/<Addon>.mcaddon` (each add-on's changelog starts with that link). `Family-Mods.mcaddon` has them all. The release fails if the root `CHANGELOG.md` has no section for its version.
### Branches, worktrees and PR stacks (since 2026-12-21)

Workspace rule (see `../../AGENTS.md`): every piece of work gets its own **git worktree** and branch; nothing is committed straight to `main`. Several things often run at once (fixes, new features, feature changes, other agent sessions), and separate worktrees keep them from touching each other's files.

- **Branch names:** `<addon>/<change>` in lowercase with dashes, e.g. `cooper-city-kitchen/kitchen-islands`, `souls-rng/ice-spear-fix`; tooling and docs: `tools/<change>`, `docs/<change>`; releases: `release/vX.Y.Z`.
- **Where:** `.worktrees/<branch with / as ->` inside this repo (git-ignored), e.g. `git worktree add .worktrees/cooper-city-kitchen-kitchen-islands -b cooper-city-kitchen/kitchen-islands main`. Agent sessions started in their own worktree can use that one instead.
- **New worktree setup:** `npm install` in it (node_modules isn't shared), then build and deploy from **that** worktree: `& 'C:\Program Files\nodejs\node.exe' '<worktree>\tools\deploy.mjs' <Addon>`. Every worktree deploys to the same `<Addon>-BP` / `-RP` dev folders, so only the last deployed copy of an add-on is in the game: say which branch is deployed when asking the user to test.
- **Stacks:** changes that build on each other (e.g. a new block set, then its recipes, then a tweak to it) are a stack, one PR per layer, with `gh stack` (installed: `github/gh-stack`): `gh stack init`, commit, `gh stack add <next-branch>`, commit, ..., `gh stack submit` (creates the PRs), `gh stack sync` / `rebase` after the bottom merges, `gh stack merge`. `gh stack --help` for the rest. Independent changes get their own branch and PR, not a stack.
- **PRs:** base `main` (or the branch below in a stack); CI (`ci.yml`, jobs `build` and `test`; `pr.yml`, job `conventions`) runs on every PR. Title in the pattern below ("Cooper City Kitchen: kitchen islands"); body says what changed and that it was tested in game.
- **Merging:** the repo allows **squash merges only** and **deletes the branch on GitHub after merge** (settings since 2026-12-21). GitHub enforces it (ruleset `main`, since 2026-12-22): changes reach `main` only through a PR, squash only, no force-push or deletion, and the checks `build`, `test`, `gametest`, `conventions` and `playtest` must pass. `playtest` passes by itself for PRs players can't notice; a PR that changes an add-on's `packs/` or `src/` needs the label **`playtest-ok`**, which only Samuel adds after playing the preview (agents never add it; see `.github/workflows/AGENTS.md`). Native auto-merge is on (`gh pr merge <n> --squash --auto`).
- **Agent flow (user decision 2026-12-21):** once a change is committed on its branch (add-on changes only after the user confirmed them in game), the agent pushes the branch, opens the PR, watches CI, and **squash-merges as soon as every check passes** (`gh pr checks <n> --watch`, then `gh pr merge <n> --squash`). CI fails: fix on the branch, push, wait again; never merge red. Stacks: merge bottom-up, `gh stack sync` between layers. Tags, releases and secrets still only when the user asks.
- **After merge:** `git pull` in the main checkout (if it has no uncommitted work), `git worktree remove .worktrees/<name>`, `git branch -D <branch>` (GitHub already deleted the remote branch).
- The root AGENTS.md Contents table is a shared file: change only your add-on's row on your branch; conflicts there are resolved by keeping every session's row.

### Build, test, commit

1. In the change's worktree (above), edit `<Addon>/src/` (TypeScript) or `<Addon>/packs/` (JSON, textures).
2. `npm run build`; fix type errors before deploying.
3. **GameTest (since 2026-12-21):** for every change whose behaviour a script can check (a weapon's on-hit effect, damage, knockback, a power, fall damage, a block's states after placing or using it, sitting, doors), add or update a test in `gametest/src/<addon>.ts` in the same branch, prove it fails with the feature broken, then run `npm run gametest` until everything passes. See `gametest/AGENTS.md`. Skip only what a script can't see: textures, models, hold poses, particles, sounds, forms.
4. Deploy (see Commands; agents use the user's terminal), or for a phone or iPad `npm run preview` after pushing (see "Preview builds").
5. In game: `/reload` for script changes; `/reload all` (or reopen the world) for JSON, model and texture changes. Still old? Restart Minecraft.
6. Ask the user to test, and say what the GameTests already confirmed (with the measured numbers) so the in-game check is about how it looks and feels. User confirms it works -> add the player-facing change file `changes/<branch>.md` (see Changelogs), commit on the branch, then PR (see above). Message and PR title: `<Add-on name>: <change>` ("Fish Weapons: longer Swordfish dash").

### Rules

- Test in a throwaway world, never in the kids' worlds.
- Agents can't see the game: run `npm run gametest` first, then ask the user to test and what they saw, including content-log errors. A bug the user finds that a script could catch gets a GameTest in the fix.
- Before sharing to the iPad: bump the repo version with `npm run version:set` (see Package and release). Never hand-edit one manifest's version.
- Tunable numbers go in named constants at the top of `src/main.ts`.
- New Bedrock knowledge (a fix, a gotcha, a version change) goes into `../../04-Reference/Minecraft-Bedrock/`.
- Never install add-ons into the game's normal `behavior_packs`/`resource_packs` folders from here; use the development folders via `deploy`. Two packs with the same UUID in both places conflict.

## Open items

- **Release v1.0.0 (planned week of 2026-12-21):** Souls RNG and the Cooper City add-ons ready for the kids on Christmas morning (2026-12-25). Version goes 0.0.1 -> 1.0.0 directly (`npm run version:set -- 1.0.0`); it is a major anyway (Ink Kunai removed, `furn:ipad`/`furn:iphone` renamed). Before it: Fish Weapons retested (the Cooper City room split is done and works in game, 2026-12-21; old `Cooper-City-BP`/`-RP` dev copies are in the Recycle Bin), everything committed. Tag and push only when the user asks.
- Retest Fish Weapons in game after the TypeScript conversion and 2.12.0 move.
- **iPad distribution (2026-12-20):** working. First release **v0.0.1** published to `SSouik/minecraft-mods-releases` (Leap Wand, Fish Weapons, Ink Kunai, Ninja Pack, Furniture; Souls RNG, then called Elemental Powers, waited for its in-game test). `RELEASES_TOKEN` secret is set (fine-grained, Contents: Read and write on the releases repo; a 403 on "Create release" means that permission is missing). iPad install from the release link confirmed working 2026-12-20.
- **2026-12-20:** standalone Ink Kunai archived to `../../99-Archive/02-Projects/Minecraft-Mods/Ink-Kunai/` (Ninja Pack has the same kunai); Furniture renamed Cooper City (folder `Cooper-City/`, same `furn:` namespace and UUIDs). Removing an add-on is a **major** bump at the next release. **2026-12-21:** `furn:ipad` / `furn:iphone` renamed `furn:tablet` / `furn:phone` (generic names); placed ones vanish from worlds, also part of that major bump. The iPad keeps the old Ink Kunai pack until it is deleted in Settings > Storage, The old `Furniture-BP`/`-RP` and `Ink-Kunai-BP`/`-RP` dev copies were moved to the Recycle Bin the same day (they shared UUIDs with the new folders). Cooper City retested in game after the rename.
- VS Code Bedrock extensions (Blockception, Mojang debugger): suggested, not installed.
- All 33 saved worlds (Bedrock, Preview, Java) were moved to the Recycle Bin on 2026-12-20 by the "fish-weapons-mod" session, at the user's request. Restorable only until the bin is emptied.
- GitHub (since 2026-12-20, account `SSouik`): code in **public** (since 2026-12-22, was private) `SSouik/minecraft-mods` (`origin`; work goes in through PRs from branches, no direct pushes to `main` since 2026-12-21); releases go to **public** `SSouik/minecraft-mods-releases` (first release v0.0.1). Never push code or docs to the releases repo, only built `.mcaddon` files. Everything committed to `minecraft-mods` is public: no personal details, no paths with user names, nothing from `01-Life`.

## Related

- `../../04-Reference/Minecraft-Bedrock/` — how everything works; `vendor/bedrock-samples/` for vanilla definitions
- Game data on this PC: `%APPDATA%\Minecraft Bedrock\Users\Shared\games\com.mojang\` (`development_*_packs`, `minecraftWorlds`)
