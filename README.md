# Minecraft mods

Bedrock Edition add-ons, all in this one git repo. Each add-on is its own folder.

| Add-on | What |
|---|---|
| `Starter-Addon` | Leap Wand. Copy it to start a new add-on |
| `Fish-Weapons` | Five fish weapons with powers |
| `Ink-Kunai` | Throwing kunai with ink tips that splatter ink on hit |
| `Ninja-Pack` | Ninja outfit, plus kunai and katanas with ink, poison, fire and ice powers |
| `Furniture` | TVs, couches, chairs, a dining table, a gaming PC, a game console, an iPad and an iPhone. Sit on seats and switch screens on |
| `Elemental-Powers` | Super powers: hold for a stream of fire, sneak and tap to throw a fireball |

## Use

Open a terminal in this folder:

1. `npm install` (first time only)
2. `npm run deploy` builds every add-on and copies them into Minecraft. Add a name to do just one: `npm run deploy -- Fish-Weapons`
3. In Minecraft, activate the add-on's behavior pack in a test world. After a script change type `/reload`; after an item, recipe or texture change, reopen the world.

## Share to the iPad

`npm run package` writes `.mcaddon` files to `dist/`. Releases: bump with `npm run version:set -- patch`, commit, `git tag v<version>`, `git push origin main --tags`; GitHub publishes them to the public releases repo. The iPad downloads https://github.com/SSouik/minecraft-mods-releases/releases/latest/download/Family-Mods.mcaddon

How to start a new add-on, and everything else: `AGENTS.md`.
