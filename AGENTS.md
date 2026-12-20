# 02-Projects/Minecraft-Mods

**What:** Minecraft **Bedrock Edition** add-ons Samuel makes to play with his kids. **One git repo for all add-ons** (this folder), one subfolder per add-on, shared build and deploy tooling.
**Why:** Custom items, mobs and gameplay for family worlds: the PC hosts, the kids play on an iPad. One repo keeps every add-on, its history and the tools in one place.

Claude acts as the **Minecraft manager** here: owns the add-ons, the workflow and the reference docs, and keeps them current.

## Contents

| Path | What | Status |
|---|---|---|
| `Starter-Addon/` | Leap Wand (`starter:`): the template for new add-ons | Works in game (2026-12-20) |
| `Fish-Weapons/` | Five fish weapons with powers (`fishy:`), made with the kids | Converted to TypeScript 2026-12-20; needs an in-game retest |
| `Ink-Kunai/` | Throwing kunai with ink tips that splatter ink on hit (`inkk:`), made for the kids | Works in game (2026-12-20) |
| `Ninja-Pack/` | Ninja outfit (hood, gi, pants, tabi; full set gives speed and jump) plus kunai and katanas in ink, poison, fire and ice (`ninja:`); textures from `art/make-textures.mjs` | Works in game (2026-12-20) |
| `Furniture/` | Placeable furniture blocks (`furn:`): TVs, couches, arm chair, dining table and chair, gaming PC, game console, iPad, iPhone; sit on seats, switch screens on | Works in game (2026-12-20) |
| `tools/` | Shared `build.mjs` and `deploy.mjs` (find add-ons automatically) | |
| `package.json` | Shared dev dependencies (`typescript`, `@minecraft/server` types) and npm scripts | |
| `tsconfig.base.json` | Compiler settings every add-on's `tsconfig.json` extends | |

An add-on is any top-level folder containing `packs/BP/manifest.json`.

## Platform facts

- Bedrock only. Not Java Edition: no JDK, Fabric, Forge, NeoForge.
- PC: Minecraft for Windows 1.26.71 (Preview 1.27.22 also installed). Kids: iPad.
- Script API: `@minecraft/server` **2.12.0 stable** for every add-on. No beta APIs in anything the kids play. `min_engine_version` 1.26.70.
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

**Agents: run the deploy copy in the user's Terminal panel** (`run_in_terminal`), e.g. after building:
`& 'C:\Program Files\nodejs\node.exe' 'C:\Users\essou\Documents\Workspace\02-Projects\Minecraft-Mods\tools\deploy.mjs'`
Copies made from the agent's own shell into `%APPDATA%` may be invisible to the game.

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

1. Copy `Starter-Addon/` to `<Addon-Name>/` (skip `build/`). Folder name: `Title-Case-With-Dashes`; it becomes the deployed pack name.
2. New UUIDs for every header and module (`[guid]::NewGuid()`); the RP header uuid also goes in the BP `dependencies`.
3. Pick a namespace (short, lowercase) and replace `starter:` everywhere.
4. Update names/descriptions in both manifests, README, AGENTS.md and every sub-folder AGENTS.md.
5. `npm run build`, deploy, test in game, commit (`Add <Addon> add-on`).
6. Add a row to the Contents table above.

### Build, test, commit

1. Edit `<Addon>/src/` (TypeScript) or `<Addon>/packs/` (JSON, textures).
2. `npm run build`; fix type errors before deploying.
3. Deploy (see Commands; agents use the user's terminal).
4. In game: `/reload` for script changes; reopen the world for JSON/texture changes.
5. User confirms it works -> commit. Message names the add-on and the gameplay change ("Fish Weapons: longer Swordfish dash").

### Rules

- Test in a throwaway world, never in the kids' worlds.
- Agents can't see the game: ask the user to test and what they saw, including content-log errors.
- Before sharing to the iPad: bump `header.version` (and module versions, and the BP's RP dependency) in the add-on's manifests.
- Tunable numbers go in named constants at the top of `src/main.ts`.
- New Bedrock knowledge (a fix, a gotcha, a version change) goes into `../../04-Reference/Minecraft-Bedrock/`.
- Never install add-ons into the game's normal `behavior_packs`/`resource_packs` folders from here; use the development folders via `deploy`. Two packs with the same UUID in both places conflict.

## Open items

- Retest Fish Weapons in game after the TypeScript conversion and 2.12.0 move.
- **iPad distribution (chosen 2026-12-20; both repos created, package script and workflow next):** private repo for this code; a public releases-only repo; `npm run package` builds `dist/<Addon>.mcaddon` plus a combined `Family-Mods.mcaddon` and refuses versions that were not bumped; a GitHub Actions workflow on a tag push builds the files and publishes them as a release in the public repo; the iPad bookmarks `releases/latest/download/Family-Mods.mcaddon` and opens it in Minecraft. Not built yet. Fish Weapons has an older hand-made export in `Fish-Weapons/dist/` (version 1.0.0, pre-conversion).
- VS Code Bedrock extensions (Blockception, Mojang debugger): suggested, not installed.
- All 33 saved worlds (Bedrock, Preview, Java) were moved to the Recycle Bin on 2026-12-20 by the "fish-weapons-mod" session, at the user's request. Restorable only until the bin is emptied.
- GitHub (since 2026-12-20, account `SSouik`): code in **private** `SSouik/minecraft-mods` (`origin`, push `main` after each commit); releases go to **public** `SSouik/minecraft-mods-releases` (README only so far). Never push code or docs to the public repo, only built `.mcaddon` files.

## Related

- `../../04-Reference/Minecraft-Bedrock/` — how everything works; `vendor/bedrock-samples/` for vanilla definitions
- `../../01-Life/Family/` — the family this is for
- Game data on this PC: `%APPDATA%\Minecraft Bedrock\Users\Shared\games\com.mojang\` (`development_*_packs`, `minecraftWorlds`)
