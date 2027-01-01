# Minecraft mods

Bedrock Edition add-ons, all in this one git repo. Each add-on is its own folder.

| Add-on | What |
|---|---|
| `Starter-Addon` | Leap Wand. Copy it to start a new add-on |
| `Ninja-Pack` | Ninja outfit, plus kunai and katanas with ink, poison, fire and ice powers |
| `Cooper-City-Core` + `Cooper-City-Kitchen`, `-Living-Room`, `-Bathroom`, `-Bedroom`, `-Game-Room`, `-Building` | Cooper City, one add-on per room (Core holds the shared script and textures; turn it on with the rooms): kitchen and dining room, living room (TVs, couches, lamps, plants, fireplaces), bathroom with spa, bedroom, game room (gaming PCs, consoles, arcade machines, phones, tablets, gaming chairs), building parts (bricks, roofs, windows, front doors), all in many colours. Sit on seats, switch screens on, run water, sleep in beds |
| `Souls-RNG` | Souls RNG super powers: fire, ice, wind, poison, lightning, water, earth, nature, light, shadow, lava, crystal, void and soul, each with its own weapon. Streams, power balls, a lightning strike, a meteor, a ball of light, a black hole, a lava volcano, crystal cages, teleporting (blink, swap places with a mob), flying and trails, plus a hooded cape, a superhero suit (chestplate, pants, boots) and glowing eyes for each element. Powers change blocks (fire, ice, slime puddles, stone pillars, flowers, light spots, magma pools, crystal cages, warp pads...). `/power fire` gives you a power, its weapon and its outfit |
| `Emberwood` | Emberwood: a co-op forest survival game. Keep the Ember burning with wood and coal, stay in its light where the Mossmaw can't reach you, and fight off the monsters that raid the camp at night. `/emberwood start` builds the camp |

## Use

Open a terminal in this folder:

1. `npm install` (first time only)
2. `npm run deploy` builds every add-on and copies them into Minecraft. Add a name to do just one: `npm run deploy -- Ninja-Pack`
3. In Minecraft, activate the add-on's behavior pack in a test world. After a script change type `/reload`; after an item, recipe or texture change, reopen the world.

## Share to the iPad

**Newest release** (from v1.0.0 on): https://github.com/SSouik/minecraft-mods/releases/latest/download/Family-Mods.mcaddon. Open it in Safari on the iPad, then open the file with Minecraft. Until v1.0.0 is out this link gives a 404 page: releases moved into this repo on 2026-12-22, and v0.0.1 is still in the archived [minecraft-mods-releases](https://github.com/SSouik/minecraft-mods-releases/releases/latest/download/Family-Mods.mcaddon).

**Before a release**, try `main` or any branch with a beta build: Actions -> **Beta** -> Run workflow (or `npm run beta`). For `main` the link is https://github.com/SSouik/minecraft-mods/releases/download/beta-main/Family-Mods-Beta.mcaddon. Betas are separate `[Beta]` packs and are deleted after 7 days.

**Releasing:** Actions -> **Start a release** opens a Release PR; merging it publishes the `.mcaddon` files as a GitHub release of this repo. `npm run package` builds the same files locally in `dist/`. Details: `docs/releases.md`.

How to start a new add-on, and everything else: `AGENTS.md`.
