# 02-Projects/Minecraft-Mods

**What:** Minecraft **Bedrock Edition** add-ons Samuel makes to play with his kids. **One git repo for all add-ons** (this folder), one subfolder per add-on, shared build and deploy tooling.
**Why:** Custom items, mobs and gameplay for family worlds: the PC hosts, the kids play on an iPad. One repo keeps every add-on, its history and the tools in one place.

Claude acts as the **Minecraft manager** here: owns the add-ons, the workflow and the reference docs, and keeps them current.

## Contents

| Path | What | Status |
|---|---|---|
| `Starter-Addon/` | Leap Wand (`starter:`): the template for new add-ons | Works in game (2026-12-20) |
| `Ninja-Pack/` | Ninja outfit (hood, gi, pants, tabi; full set gives speed and jump) plus kunai and katanas in ink, poison, fire and ice (`ninja:`); textures from `art/make-textures.mjs` | Works in game (2026-12-20) |
| `Cooper-City-Core/` | Cooper City Core (was Cooper City until the room split 2026-12-21, before that Furniture): the shared heart of the Cooper City add-ons, **no blocks of its own** since every room was split off (2026-12-21). It has the one script that runs every `furn:` block in every room (sit, open / close, switch on, multi-block TVs, fridges, beds, wardrobes, doors, fireplaces and chimneys, water, gadgets), the seat entity, particles, every block texture and the art generators (`art/`: models, textures, `move-to-room.mjs`). Every room add-on depends on it | Works in game (2026-12-20), including the bathroom, corner sofas and the 16 colours; cabinet finishes and wall cabinet work in game; multi-block TVs work in game; lights, fridges, the 2026-12-21 variants and the kitchen work in game (2026-12-21); bar stools, small appliances, decor and utensils work in game (2026-12-21); bathroom accessories, towels, plants and spa work in game (2026-12-21); gaming gear works in game (2026-12-21); living room decor works in game (2026-12-21); bedroom works in game (2026-12-21); fireplaces work in game (2026-12-21); bricks and roofs work in game (2026-12-21); windows work in game (2026-12-21); front doors work in game (2026-12-21); kitchen cabinets work in game (2026-12-21); split into Core + Kitchen 2026-12-21, works in game (2026-12-21); every room split off 2026-12-21, works in game (2026-12-21) |
| `Cooper-City-Kitchen/` | Cooper City Kitchen (2026-12-21, split out of Cooper City): the kitchen and dining room, 159 `furn:` blocks: dining tables and chairs in 9 finishes, fridges (2 high, 7 colours), stoves, cooktop cabinets, kitchen base cabinets in 8 finishes x 5 countertops, dishwashers, microwaves, kitchen and outdoor garbage cans, bar stools, working coffee machine, toaster and blender, counter decor and utensils. No script: needs Cooper City Core (BP dependency) | Works in game after the split (2026-12-21) |
| `Cooper-City-Living-Room/` | Cooper City Living Room (2026-12-21, split out of Cooper City Core): the living room, 194 `furn:` blocks: TVs in 4 sizes (on a stand, on the wall, from the ceiling), couches and arm chairs in 16 colours (couches join into rows and L / U corner sofas), lights (pendant, ceiling, chandelier, sconce), coffee tables, lamps, house plants, indoor trees, flowers, pillows and blankets that sit on couches and coffee tables, fireplaces and wood stove you light and cook on, roof chimneys the smoke comes out of, and rugs in 12 styles that join into big rugs of any shape plus 4 round rugs, each also as a rug floor (a full wood floor block with the rug on top, so furniture stands on it). No script: needs Cooper City Core (BP dependency) | Split 2026-12-21; works in game (2026-12-21); rugs and rug floors added 2026-12-22, GameTests pass, not yet seen in game |
| `Cooper-City-Bathroom/` | Cooper City Bathroom (2026-12-21, split out of Cooper City Core): the bathroom, 94 `furn:` blocks: toilets that flush, sinks, bathtubs and showers in several styles and colours, shower tray and glass, bathroom, wall and mirror cabinets in 8 finishes, a frosted bathroom window, toilet paper holders, towels and bath mats, bathroom accessories and spa pieces. No script: needs Cooper City Core (BP dependency) | Split 2026-12-21; works in game (2026-12-21) |
| `Cooper-City-Bedroom/` | Cooper City Bedroom (2026-12-21, split out of Cooper City Core): the bedroom, 46 `furn:` blocks: single and double beds in 8 colours and bunk beds, 2 blocks long, that you can sleep in; nightstands and dressers in the 8 cabinet finishes; 2-high wardrobes; clothes racks. No script: needs Cooper City Core (BP dependency) | Split 2026-12-21; works in game (2026-12-21) |
| `Cooper-City-Game-Room/` | Cooper City Game Room (2026-12-21, split out of Cooper City Core): the game room, 55 `furn:` blocks: gaming PCs, gaming laptops and desks, game, handheld and retro consoles, 2-high arcade machines, phones and tablets, gaming chairs, headsets and controllers, all generic and in several colours; screens switch on. No script: needs Cooper City Core (BP dependency) | Split 2026-12-21; works in game (2026-12-21) |
| `Cooper-City-Building/` | Cooper City Building (2026-12-21, split out of Cooper City Core): the building parts, 29 `furn:` blocks: fieldstone, red brick and white brick blocks, stairs, shingled roofs and shingle-topped roof blocks to match the fireplaces; windows in white vinyl, wood and black metal (1x1, tall, sliding, picture); front doors in red, white, sage, oak and modern black. No script: needs Cooper City Core (BP dependency) | Split 2026-12-21; works in game (2026-12-21) |
| `Cooper-City-Christmas/` | Cooper City Christmas (2026-12-22): Christmas decorations, 19 `furn:` blocks: Christmas trees (big, snowy, little in a pot) whose lights switch on and off, presents in 5 papers and a stack that rattle when tapped, stockings for the fireplace, a lit wreath, string lights that join along a wall, a snowman, milk and cookies for Santa, a big candy cane, a gingerbread house. No script: needs Cooper City Core (BP dependency; Core's `CHRISTMAS_FUN` has the taps) | New 2026-12-22; GameTests pass, not yet seen in game |
| `Cooper-City-Town/` | Cooper City Town (2026-12-23): the town, first layer **build kits**, 4 `furn:` blocks: House Kit, Coffee Shop Kit, Grocery Store Kit, Farm Kit. Hold a kit and its layout is drawn on the ground where you look (a 2D map with a grid, red where something is in the way; since 2026-12-25); tap, and the building rises there layer by layer in a few seconds, already furnished with Cooper City blocks, its front towards the player. A kit only replaces natural blocks (grass, dirt, plants, snow, stone) and clears whole trees in the way (only what is surely a tree: log cabins are safe): with anything built in the way it says "Not enough room" and builds nothing. Each building names the townsperson who will work there (barista, grocer, farmer; Cooper City Life, later). No script: needs Cooper City Core (BP dependency; Core's `src/kitplacer.ts` draws the map, `src/buildkits.ts` builds, `src/blueprints/` are the buildings) | New 2026-12-23; GameTests pass (every kit facing all four ways), not yet seen in game; placement map 2026-12-25, GameTests pass, not yet seen in game |
| `Souls-RNG/` | Souls RNG (named by the kids; was Aura RNG, before that Elemental Powers): elemental super powers (`elem:`). Fourteen powers: Fire, Ice, Wind, Poison, Lightning, Water, Earth, Nature, Light, Shadow, Lava, Crystal, Void, Soul. Each: hold for a stream, sneak + use for a special (balls; ice bursts a line of ice spikes out of the ground from your feet the way you look, freezing and tossing up mobs (2026-12-23, was a thrown icicle); wind's ball drops a tornado that pulls mobs in, spins them up and flings them out; lightning calls a storm of 5 strikes where you look, its arc chains from mob to mob, holding it gives Speed I and its bolts charge creepers (2026-12-23), earth calls down a meteor that crashes where you look (was stone pillars until 2026-12-22), nature's seed ball bursts into vines that grab mobs and hold them, holding nature heals fast (2026-12-23), light's ball of light bursts into a flash that blinds mobs, burns undead and heals friends, shadow's smoke withers mobs and holding shadow gives night vision (2026-12-23), its orb opens a black hole that pulls mobs in and collapses, lava raises a small volcano where you look that shoots magma bombs at mobs, crystal's ball roots and cages mobs, void's rift beam hits for 3 and holding void keeps endermen calm (2026-12-23), void teleports: blink where you look or swap places with a mob, no fall damage; soul's stream drains health back and its special sends spirit wolves that hunt mobs (no bite limit and mobs can fight them, 10 souls from kills call a giant soul wolf, soul speed on soul sand, 2026-12-23), hold jump to fly (Shadow: invisible while flying), a landing splash in the element's look, a trail. A weapon for every element (`Element.weapon`): it gives the same powers as the power item, hits like a sword with its own on-hit power, and `/power <element>` (was `/elem:suit`) puts it in hotbar slot 1 next to the power in slot 0: Fire Sword (gladius), Icicle Spear (freezes), Wind Glaive (launches mobs up), Venom Dagger (poison and wither), Thunder Hammer (stun and a bolt), Tide Trident (slows), Boulder Axe (lifts), Thorn Whip-Sword (roots, heals you, lashes mobs up to 6 blocks away and pulls them in), Sun Lance (extra damage to undead), Shadow Scythe (blinds), Magma Greatsword (burns), Amethyst Blade (slows), Rift Katana (warps the mob away), Soul Staff (drains health back; use fires a soul blast instead of the stream, sneak + use still calls the wolves); the long ones have 3D held models. Ice frost-walks over water, skates faster on ice and snow and never takes freezing damage while held (2026-12-22). Water gives Water Breathing when held, and from the Water cape or any Water armour piece, its special is a tidal wave that sweeps mobs along the ground, and use with the Tide Trident throws it (instead of the water jet) and it flies back (2026-12-23). Wind is the flying expert: no fall damage, Jump Boost II, elytra-style gliding (let go of jump in the air, look down to dive, sneak to stop) and faster flying. Fourteen matching hooded capes (`elem:<element>_cape`, helmet slot since 2026-12-20; small fly/trail bonus with the matching power). Armour per element: `elem:<element>_chestplate`, `_pants`, `_boots` (iron-like; full set of the held power = Resistance I). Hoods draw glowing eyes in the colour of the held power. A random power on first join: a spin lands on an element and gives its full set; `/reroll` spins again (2026-12-22). Block effects (always on since 2026-12-22; there are no in-game settings): fire lights fires and melts snow/ice, ice makes frosted ice and its spikes are `elem:ice_spike` blocks that shatter, poison leaves `elem:slime_puddle` blocks that dry up (its ball leaves a lingering poison cloud, and mobs that die poisoned burst and poison their neighbours, 2026-12-22), wind blows plants and snow away, lightning makes glass, water cools lava, the earth meteor digs a crater in natural ground (never built blocks) with a magma block at the bottom, nature grows plants and crops, light leaves invisible glowing `elem:light_spot` blocks that fade, the black hole tears up plants and snow, lava leaves glowing `elem:magma_pool` blocks that cool and raises `elem:volcano_rock` volcanoes that crumble, crystal builds `elem:crystal_cage` blocks around rooted mobs that shatter and grows amethyst on stone, void blinks leave linked `elem:warp_pad` pairs that teleport players and pets, soul turns sand into soul sand and lights soul fire | Powers work in game (2026-12-20); capes work in game too (2026-12-20); helmet-slot move, armour, eyes and `/elem:suit` work in game (2026-12-21); block effects (fire, plants burning, ice, slime) work in game (2026-12-21); Earth, Nature and Light (added 2026-12-21) work in game (2026-12-21); Shadow, Lava and Crystal (added 2026-12-21) work in game (2026-12-21); Void (added 2026-12-21) works in game (2026-12-21); landing splashes and the wind tornado work in game (2026-12-21); Soul (added 2026-12-21) works in game (2026-12-21); the Fire Sword works in game (2026-12-21); Ice reworked to ice instead of snow (icicle throw), works in game (2026-12-21); the Icicle Spear works in game (2026-12-21); Wind's flying perks and the Wind Glaive work in game (2026-12-21); the other 11 weapons, Water Breathing and `/elem:suit` slots 0 and 1 merged 2026-12-22 after Samuel's playtest; `/elem:suit` renamed `/power`, `/elem:settings` removed and block effects always on (2026-12-22) |
| `gametest/` | In-game automated tests (GameTest framework) for every add-on, run headless on a Bedrock Dedicated Server: `npm run gametest`. Not an add-on (no `packs/BP/`), never packaged; uses the beta `@minecraft/server-gametest`, so test servers only | Working (2026-12-21): content of all add-ons, every Souls RNG weapon (its own on-hit power, and the same stream, special, flying, holder, full-set, suit, safety and durability as its power item; 2026-12-22), Wind no fall damage, Water Breathing, every Cooper City behaviour a script can see (multi-block pieces, couches, bath, beds, cooking, gadgets) |
| `tools/` | Shared `build.mjs`, `deploy.mjs`, `package.mjs`, `version.mjs`, `check.mjs`, `xref.mjs`, `changelog.mjs` (find add-ons automatically) | |
| `.github/workflows/` | CI (`ci.yml`), PR conventions (`pr.yml`), PR labels and the playtest check (`lifecycle.yml`), the Release button (`release-start.yml`), the release (`release.yml`) and beta builds for devices (`beta.yml`) | Working: CI passes; v0.0.1 released 2026-12-20 |
| `changes/` | Changelog entries waiting for the next release, one file per PR (`changes/<branch>.md`); folded into the changelogs at release. See its AGENTS.md | |
| `docs/` | Longer how-tos: `pr-lifecycle.md` (branches, draft PRs, playtest labels, merging) and `releases.md` (versioning, the Release button, beta builds). See its AGENTS.md | |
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
| `Cooper-City-Christmas/` | Christmas trees with lights, presents, stockings, wreath, string lights, snowman, candy cane, gingerbread house, milk and cookies | New 2026-12-22, for Christmas morning |
| Cooper City Food | Foods and ingredients, cooking on the kitchen's stoves / ovens / microwaves, plates and trays | Planned after the room split; builds on Kitchen |
| Cooper City Cars | Rideable, steerable cars in colours (police, fire truck, ice cream truck, bus), car key, horn, petrol pump | Planned; prototype one car first |
| `Cooper-City-Town/` | **Build kits** (2026-12-23): a kit block builds a furnished House, Coffee Shop, Grocery Store or Farm by itself. Still planned here: roads, lane lines, crosswalks, traffic lights, street lamps, signs, shop counters, shelves, cash register | Build kits new 2026-12-23; the rest planned |
| Cooper City Life | Cooper Coins, ATM, shops that sell, a phone with simple apps (needs `@minecraft/server-ui`, check its stable version first), townspeople (workers for the Town build kits' shops and farm: each blueprint names its job and worker spot, and Core sends the script event `furn:kit_built`), pets | Planned |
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
| `npm run build -- Ninja-Pack` | Just one add-on (any list of folder names works) |
| `npm run deploy` | Build, then copy every add-on to Minecraft's development folders as `<Addon>-BP` / `<Addon>-RP` |
| `npm run deploy -- Starter-Addon` | Build all, deploy just one |
| `npm run check` | Strict JSON parse of every `.json` under each add-on's `packs/`, then the cross-reference check (`tools/xref.mjs`: missing items, textures, models, translations) and block model sizes (`tools/geometry.mjs`: at most 30 px per axis). CI runs it on every PR |
| `npm run size` | Size report per add-on (blocks, block variants, ticking blocks, items, entities, model cubes, textures, files) and for all together, with budgets; over budget is a warning (also on the PR in CI), never a failure. `npm run check` prints it too. Budgets and why: `tools/size.mjs`; keep each add-on under them, split or slim it instead |
| `npm test` | Run the tool tests in `tools/test/` (run `npm run build` first). CI runs them on every PR |
| `npm run gametest` | Build everything and run the GameTests in `gametest/` on a Bedrock Dedicated Server (downloaded once, no game window): items, blocks and entities load; behaviour tests with simulated players. Prints pass/fail per test and measured numbers. CI runs it on every PR (job `gametest`). See `gametest/AGENTS.md` |
| `npm run package` | Build, check JSON and manifest versions, write `dist/<Addon>.mcaddon`, `dist/Family-Mods.mcaddon`, `dist/versions.json`, `dist/release-notes.md`. `-- Ninja-Pack --out <dir>`: some add-ons, other folder; `-- --check-against <url-or-file>`: fail unless the version is higher (what the release does) |
| `npm run beta` | Put the current branch on a phone or iPad without a release: runs the Beta workflow on GitHub for the pushed branch, waits, prints the download link (see `docs/releases.md`). `npm run beta -- <branch>` for another branch |
| `npm run version:set -- patch` | Set the repo version (`patch`, `minor`, `major` or `x.y.z`) in `package.json`, `package-lock.json` and every manifest |
| `npm run changelog:release` | Fold `changes/*.md` in, move every `## Unreleased` into a `## <version> - <today>` section (version from `package.json`) and build the Family Mods section in the root `CHANGELOG.md`. The Release button runs it |
| `node tools/changelog.mjs suggest` / `notes 1.0.0` | The next version from what's waiting (any Removed -> major, any Added -> minor, else patch), and why / print a release's Family Mods section (its release notes) |

**Agents: run the deploy copy in the user's Terminal panel** (`run_in_terminal`), e.g. after building:
`& 'C:\Program Files\nodejs\node.exe' '<repo>\tools\deploy.mjs'` (`<repo>` = this folder or the worktree's full path)
Copies made from the agent's own shell into `%APPDATA%` may be invisible to the game.

## Package and release

Full details: **`docs/releases.md`** (versioning, release steps, beta builds, known issues).

- Releases are GitHub releases of this repo with the `.mcaddon` files (since 2026-12-22; v0.0.1 is in the archived `SSouik/minecraft-mods-releases`). The iPad bookmarks **https://github.com/SSouik/minecraft-mods/releases/latest/download/Family-Mods.mcaddon** (always the newest release). Consoles can't import files: `../../04-Reference/Minecraft-Bedrock/switch-and-consoles.md`.
- **One version for everything** in `package.json`; every manifest matches it. Change it only through a release (`npm run version:set`); a pack only updates on the iPad when its version goes up.
- **Releasing = the Release button:** Actions -> **Start a release** (Samuel). It picks the version from the change files (Removed -> major, Added -> minor, else patch), opens the PR `Release: v<version>` with the notes and a beta; Samuel plays it, adds `playtest-ok` and merges; the merge publishes and tags it.
- **Beta builds** put any pushed branch on a phone or iPad without a release: automatic for add-on PRs (link in the PR's Beta comment), or `npm run beta` for any branch. Separate `[Beta]` packs, deleted when the PR closes or after 7 days.
- Agents never create tags, releases, tokens or secrets, never run **Start a release** and never merge a Release PR, unless the user asks in chat for that step. Beta builds are the exception: agents may publish them whenever the user wants to try a branch on a device.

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
5. `npm run build`, `npm run gametest` (its items, blocks and entities are checked automatically; add `gametest/src/<addon>.ts` for its behaviour), deploy, then the PR lifecycle below (title `Family Mods: add <Name>`).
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

`# <Name> changelog`, a line with its download link, `## Unreleased` (kept, normally empty), then `## x.y.z - YYYY-MM-DD` sections, newest first, each with `### Added` / `Changed` / `Fixed` / `Removed` lists.

- **Every PR that changes an add-on's `packs/` or `src/` adds a change file** `changes/<branch with / as ->.md` (since 2026-12-22; CI fails otherwise): first line `# <Add-on name>`, then `### Added` / `Changed` / `Fixed` / `Removed` with `- ` lines. One file per PR, so parallel PRs never conflict. Write for the players (the kids read the release notes): what they'll see or can do, not file names. The category also sets the next version (Removed -> major, Added -> minor, else patch). Changes players can't notice (a refactor, a texture tidy-up): label the PR `no-changelog` instead. Details: `changes/AGENTS.md`. (An entry under the add-on's `## Unreleased` still counts, for PRs opened before change files.)
- Bundle news (an add-on added, removed or renamed) is a change file starting `# Family Mods`.
- Nobody writes version sections by hand: `npm run changelog:release` makes them at release time. The root file then gets `## <version> - <date>` with a `### <Add-on name>` group per add-on that changed (categories become `####`), and that section is the "What's new" of the GitHub release.

**Releases:** one bundle release per version on this repo (all add-ons share the version). Its notes list every add-on with two links: this version's `<Addon>.mcaddon`, and the always-newest `https://github.com/SSouik/minecraft-mods/releases/latest/download/<Addon>.mcaddon` (each add-on's changelog starts with that link). `Family-Mods.mcaddon` has them all. The release fails if the root `CHANGELOG.md` has no section for its version.
### PR lifecycle: branches, draft PRs, playtest labels, merging (since 2026-12-22)

**Read `docs/pr-lifecycle.md` before opening a PR.** In short:

1. One **git worktree** and branch per change (`.worktrees/<branch with / as ->`, branch `<addon>/<change>`), off `origin/main`; `npm install` in it. Changes that build on each other are a `gh stack`.
2. Build and GameTest, then push early as a **draft PR**. Every push brings `kind:` / `addon:` labels, a **Beta** comment with the iPad link (add-on PRs) and a **GameTests** comment.
3. Done and green: add the change file `changes/<branch>.md`, `gh pr ready <n>`, `gh pr merge <n> --squash --auto`, and tell Samuel the beta link and what the GameTests measured. Add-on PRs get `needs-playtest`.
4. Samuel plays it and approves with **`playtest-ok`** (it merges by itself) or asks for **`changes-requested`** (fix, push, `gh pr edit <n> --add-label needs-playtest`). `playtest-ok` is his approval record: an agent adds it **only when Samuel approves that PR in chat**, with a PR comment quoting him (see `docs/pr-lifecycle.md`, step 5). PRs that change no add-on skip this and merge when CI is green.
5. Required checks: `build`, `test`, `gametest`, `conventions`, `playtest`; squash only; never merge red. After merge: `git pull` in the main checkout, remove the worktree and the local branch.

The root AGENTS.md Contents table is a shared file: change only your add-on's row on your branch; on a conflict keep every session's row.

### Build, test, commit

1. In the change's worktree (above), edit `<Addon>/src/` (TypeScript) or `<Addon>/packs/` (JSON, textures).
2. `npm run build`; fix type errors before deploying.
3. **GameTest (since 2026-12-21):** for every change whose behaviour a script can check (a weapon's on-hit effect, damage, knockback, a power, fall damage, a block's states after placing or using it, sitting, doors), add or update a test in `gametest/src/<addon>.ts` in the same branch, prove it fails with the feature broken, then run `npm run gametest` until everything passes. See `gametest/AGENTS.md`. Skip only what a script can't see: textures, models, hold poses, particles, sounds, forms.
4. Deploy for the PC (see Commands; agents use the user's terminal). For a phone or iPad, push and open the draft PR: its Beta comment has the link (or `npm run beta`).
5. In game: `/reload` for script changes; `/reload all` (or reopen the world) for JSON, model and texture changes. Still old? Restart Minecraft.
6. Hand it to Samuel as in "PR lifecycle" above: change file `changes/<branch>.md` (see Changelogs), PR ready, auto-merge on, and tell him what the GameTests already confirmed (with the measured numbers) so the in-game check is about how it looks and feels. His `playtest-ok` label is the confirmation. PR title: `<Add-on name>: <change>` ("Ninja Pack: longer katana reach").

### Rules

- Test in a throwaway world, never in the kids' worlds.
- Agents can't see the game: run `npm run gametest` first, then ask the user to test and what they saw, including content-log errors. A bug the user finds that a script could catch gets a GameTest in the fix.
- To try a change on the iPad use a beta build; real versions only come from the Release button. Never hand-edit one manifest's version.
- Tunable numbers go in named constants at the top of `src/main.ts`.
- New Bedrock knowledge (a fix, a gotcha, a version change) goes into `../../04-Reference/Minecraft-Bedrock/`.
- Never install add-ons into the game's normal `behavior_packs`/`resource_packs` folders from here; use the development folders via `deploy`. Two packs with the same UUID in both places conflict.

## Open items

- **Release v1.0.0 (planned week of 2026-12-21):** Souls RNG and the Cooper City add-ons ready for the kids on Christmas morning (2026-12-25). Version goes 0.0.1 -> 1.0.0 directly (the Release button suggests it: Ink Kunai removed, `furn:ipad`/`furn:iphone` renamed). Before it: everything merged (the Cooper City room split is done and works in game, 2026-12-21; old `Cooper-City-BP`/`-RP` dev copies are in the Recycle Bin). Samuel presses **Start a release**; agents only when he asks.
- **Fish Weapons taken out (2026-12-22):** not needed for now; a copy is in `../../archive/02-Projects/Minecraft-Mods/Fish-Weapons/` (local only, not on GitHub). The weapons go into a future Fisherman add-on (`../Ideas/minecraft_fisherman.md`). Part of the major bump at the next release; `fishy:` items vanish from worlds until then.
- After the v1.0.0 release: decide whether to keep a playtest for every add-on PR or switch to opt-in playtests (small tweaks merge on green CI; see `docs/pr-lifecycle.md`, step 5).
- **iPad distribution (2026-12-20):** working. First release **v0.0.1** published to `SSouik/minecraft-mods-releases` (Leap Wand, Fish Weapons, Ink Kunai, Ninja Pack, Furniture; Souls RNG, then called Elemental Powers, waited for its in-game test). iPad install from the release link confirmed working 2026-12-20. **2026-12-22:** releases moved into this repo (built-in token, no `RELEASES_TOKEN`); the iPad needs the new bookmark (above) from v1.0.0 on; the old repo is archived after the first release here.
- **2026-12-20:** standalone Ink Kunai archived to `../../99-Archive/02-Projects/Minecraft-Mods/Ink-Kunai/` (Ninja Pack has the same kunai); Furniture renamed Cooper City (folder `Cooper-City/`, same `furn:` namespace and UUIDs). Removing an add-on is a **major** bump at the next release. **2026-12-21:** `furn:ipad` / `furn:iphone` renamed `furn:tablet` / `furn:phone` (generic names); placed ones vanish from worlds, also part of that major bump. The iPad keeps the old Ink Kunai pack until it is deleted in Settings > Storage, The old `Furniture-BP`/`-RP` and `Ink-Kunai-BP`/`-RP` dev copies were moved to the Recycle Bin the same day (they shared UUIDs with the new folders). Cooper City retested in game after the rename.
- VS Code Bedrock extensions (Blockception, Mojang debugger): suggested, not installed.
- All 33 saved worlds (Bedrock, Preview, Java) were moved to the Recycle Bin on 2026-12-20 by the "fish-weapons-mod" session, at the user's request. Restorable only until the bin is emptied.
- GitHub (since 2026-12-20, account `SSouik`): code in **public** (since 2026-12-22, was private) `SSouik/minecraft-mods` (`origin`; work goes in through PRs from branches, no direct pushes to `main` since 2026-12-21); releases are this repo's GitHub releases (v0.0.1 is in the archived `SSouik/minecraft-mods-releases`). Everything committed to `minecraft-mods` is public: no personal details, no paths with user names, nothing from `01-Life`.

## Related

- `../../04-Reference/Minecraft-Bedrock/` — how everything works; `vendor/bedrock-samples/` for vanilla definitions
- Game data on this PC: `%APPDATA%\Minecraft Bedrock\Users\Shared\games\com.mojang\` (`development_*_packs`, `minecraftWorlds`)
