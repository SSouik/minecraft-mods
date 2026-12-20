# Starter add-on

- Status: active
- Started: 2026-12-20
- Goal: a small working Bedrock add-on to learn from and copy
- Minecraft: Bedrock 1.26.70 or newer, `@minecraft/server` 2.12.0

Adds the **Leap Wand** (feather above a stick in a crafting table). Use it to leap where you're looking, then fall slowly.

## Try it

From the `Minecraft-Mods` folder:

1. `npm install` (first time only)
2. `npm run deploy -- Starter-Addon`
3. In Minecraft, create a test world with cheats on and activate **Starter Add-on (Behavior)** under Behavior Packs.
4. In the world, run `/give @s starter:leap_wand`.

After a script change, deploy again and type `/reload`. After changing an item, recipe or texture, leave the world and open it again.

## Where things are

| Path | What it is |
|---|---|
| `src/main.ts` | The leap effect; strengths and cooldown are at the top |
| `packs/BP` | Behavior pack: item and recipe |
| `packs/RP` | Resource pack: texture and item name |

To start a new add-on from this one, see "New add-on" in `../AGENTS.md`.
