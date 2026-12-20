# Starter add-on

- Status: active
- Started: 2026-12-20
- Goal: a small working Bedrock add-on to learn from and copy
- Minecraft: Bedrock 1.26.70 or newer, `@minecraft/server` 2.12.0

Adds the **Leap Wand** (feather above a stick in a crafting table). Use it to leap where you're looking, then fall slowly.

## Build and try it

1. `npm install` (first time only)
2. `npm run deploy` builds the script and copies both packs into Minecraft's development folders.
3. In Minecraft, create a new test world and activate **Starter Add-on (Behavior)** under Behavior Packs. Turn on cheats.
4. In the world, run `/give @s starter:leap_wand`.

After a script change, run `npm run deploy` and then `/reload` in the game. After changing an item, recipe or texture, leave the world and open it again.

## Where things are

| Path | What it is |
|---|---|
| `src/main.ts` | The leap effect; strengths and cooldown are at the top |
| `packs/BP` | Behavior pack: item and recipe |
| `packs/RP` | Resource pack: texture and item name |
| `scripts/deploy.mjs` | Copies the build into Minecraft |

When copying this project for a new add-on, replace every `uuid` in both manifests (the resource pack's header `uuid` also appears in the behavior pack's `dependencies`), the `starter:` prefix, and the folder names in `deploy.mjs`.
