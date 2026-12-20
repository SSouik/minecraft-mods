# 02-Projects/Minecraft-Mods

**What:** Minecraft **Bedrock Edition** add-ons Samuel builds to play with his kids. One folder and one git repo per add-on.
**Why:** Custom items, mobs and gameplay for family worlds: PC hosts, kids play on an iPad.

Claude acts as the **Minecraft manager** here: owns the add-ons, the workflow and the reference docs, and keeps them current.

## Contents

| Folder | What | Status |
|---|---|---|
| `Starter-Addon/` | Leap Wand: first working add-on and the template for new ones | Works in game (2026-12-20) |
| `FishWeapons_BP/` + `FishWeapons_RP/` | Fish Weapons: five `fishy:` fish weapons with scripted powers, made for the kids | Installed as a normal pack (`behavior_packs/FishWeapon`). Loose folders: no git, no build/deploy |

## Platform facts

- Bedrock only. Not Java Edition: no JDK, Fabric, Forge, NeoForge.
- PC: Minecraft for Windows 1.26.71 (Preview 1.27.22 also installed). Kids: iPad, same account system.
- Script API: `@minecraft/server` **2.12.0 stable**. No beta APIs in anything the kids play.
- Reference docs: `../../04-Reference/Minecraft-Bedrock/` (start with its AGENTS.md).

## Ways of working

### New add-on

1. Copy `Starter-Addon/` to `<Addon-Name>/` (skip `node_modules/`, `build/`, `.git/`).
2. New UUIDs for every header and module (`[guid]::NewGuid()`); the RP header uuid also goes in the BP `dependencies`.
3. Pick a namespace (short, lowercase) and replace `starter:` everywhere.
4. Rename pack folders in `scripts/deploy.mjs` (`<Addon-Name>-BP`, `-RP`) so add-ons don't overwrite each other.
5. Update names/descriptions in both manifests, README, AGENTS.md (and every sub-folder AGENTS.md), then `npm install`, `git init`, first commit.
6. Add a row to the Contents table above.

### Build, test, commit

1. Edit `src/` (TypeScript) or `packs/` (JSON, textures).
2. `npm run build` to type-check; fix errors before deploying.
3. Deploy: `npm run deploy` in the add-on folder.
   **Agents: run the deploy copy in the user's Terminal panel** (`run_in_terminal`, e.g. `& 'C:\Program Files\nodejs\node.exe' '<addon>\scripts\deploy.mjs'` after building). Copies made from the agent's own shell into `%APPDATA%` may be invisible to the game.
4. In game: `/reload` for script changes; reopen the world for JSON/texture changes.
5. User confirms it works -> commit with a message describing the gameplay change ("Raise Leap Wand jump height to 3").

### Rules

- Test in a throwaway world, never in the kids' worlds.
- Ask the user to test in game: agents can't see the game. Ask what they saw, including content-log errors.
- Before sharing to the iPad: bump `header.version` in both manifests.
- Tunable numbers (strengths, cooldowns, durations) go in named constants at the top of the script.
- Verify API names against the local `node_modules/@minecraft/server/index.d.ts` rather than memory.
- When you learn something new about Bedrock (a fix, a gotcha, a version change), add it to the matching file in `../../04-Reference/Minecraft-Bedrock/`.

## Open items

- `npm run package` to build a `.mcaddon` for the iPad: offered, not built yet.
- VS Code Bedrock extensions (Blockception, Mojang debugger): suggested, not installed.
- Fish Weapons: proposed moving the two folders into one `FishWeapons/` project (git repo, `packs/BP` + `packs/RP`, deploy script like the starter). Needs the user's OK; don't move it unasked.
- All 33 saved worlds (Bedrock, Preview, Java) were moved to the Recycle Bin on 2026-12-20 by the "fish-weapons-mod" session, at the user's request. They're restorable only until the bin is emptied.

## Related

- `../../04-Reference/Minecraft-Bedrock/` — how everything works
- `../../01-Life/Family/` — the family this is for
- Game data on this PC: `%APPDATA%\Minecraft Bedrock\Users\Shared\games\com.mojang\` (`development_*_packs`, `minecraftWorlds`)
