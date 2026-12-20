# Minecraft mods

Bedrock Edition add-ons, all in this one git repo. Each add-on is its own folder.

| Add-on | What |
|---|---|
| `Starter-Addon` | Leap Wand. Copy it to start a new add-on |
| `Fish-Weapons` | Five fish weapons with powers |

## Use

Open a terminal in this folder:

1. `npm install` (first time only)
2. `npm run deploy` builds every add-on and copies them into Minecraft. Add a name to do just one: `npm run deploy -- Fish-Weapons`
3. In Minecraft, activate the add-on's behavior pack in a test world. After a script change type `/reload`; after an item, recipe or texture change, reopen the world.

How to start a new add-on, and everything else: `AGENTS.md`.
