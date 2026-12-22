# Minecraft mods

Bedrock Edition add-ons, all in this one git repo. Each add-on is its own folder.

| Add-on | What |
|---|---|
| `Starter-Addon` | Leap Wand. Copy it to start a new add-on |
| `Fish-Weapons` | Five fish weapons with powers |
| `Ninja-Pack` | Ninja outfit, plus kunai and katanas with ink, poison, fire and ice powers |
| `Cooper-City-Core` + `Cooper-City-Kitchen`, `-Living-Room`, `-Bathroom`, `-Bedroom`, `-Game-Room`, `-Building` | Cooper City, one add-on per room (Core holds the shared script and textures; turn it on with the rooms): kitchen and dining room, living room (TVs, couches, lamps, plants, fireplaces), bathroom with spa, bedroom, game room (gaming PCs, consoles, arcade machines, phones, tablets, gaming chairs), building parts (bricks, roofs, windows, front doors), all in many colours. Sit on seats, switch screens on, run water, sleep in beds |
| `Souls-RNG` | Souls RNG super powers: fire, ice, wind, poison, lightning, water, earth, nature, light, shadow, lava, crystal and void. Streams, power balls, a lightning strike, stone pillars, a radiant flash, a black hole, a lava eruption, crystal cages, teleporting (blink, swap places with a mob), flying and trails, plus a hooded cape, a superhero suit (chestplate, pants, boots) and glowing eyes for each element. Optional block effects (fire, snow, ice, slime puddles, stone pillars, flowers, light spots, magma pools, crystal cages, warp pads...) a grown-up turns on with `/elem:settings blockeffects true` |

## Use

Open a terminal in this folder:

1. `npm install` (first time only)
2. `npm run deploy` builds every add-on and copies them into Minecraft. Add a name to do just one: `npm run deploy -- Fish-Weapons`
3. In Minecraft, activate the add-on's behavior pack in a test world. After a script change type `/reload`; after an item, recipe or texture change, reopen the world.

## Share to the iPad

`npm run package` writes `.mcaddon` files to `dist/`. Releases: bump with `npm run version:set -- patch`, commit, `git tag v<version>`, `git push origin main --tags`; GitHub publishes them to the public releases repo. The iPad downloads https://github.com/SSouik/minecraft-mods-releases/releases/latest/download/Family-Mods.mcaddon

How to start a new add-on, and everything else: `AGENTS.md`.
