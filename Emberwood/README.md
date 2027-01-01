# Emberwood

- Status: first playable version, with its own world (the Hushwood)
- Started: 2026-12-24
- Minecraft: Bedrock 1.26.70 or newer

The Ember is the last warm fire in the Hushwood, a forest where the fog comes in every night and the Mossmaw walks in it. Keep the fire burning, stay in its light, and see how many nights you can survive together.

## How to play

1. Open **Emberwood.mctemplate** with Minecraft (it's on the release page next to the packs). Then **Create New > Templates > Emberwood: the Hushwood**, and play. The packs are already in the world.
2. The game starts by itself when you arrive: you're in a clearing in the middle of the Hushwood with the Ember, a chest with tools, torches and bread, a crafting table, a well, a garden, a little tree farm and four beds. Everyone gets a wooden axe, a wooden pickaxe and some torches.
3. **By day (10 minutes):** chop wood, mine coal in the rocky cliff, find food. The pond and stream are close by.
4. **At dusk** a horn sounds and the screen says "Night 1". Get back to the fire.
5. **At night (5 minutes):** stay inside the fire's light: the Mossmaw can't come in. Nothing can hurt the Mossmaw, but light and fire scare it: hold a torch and it won't come close, hit it with a torch and it jumps back. The other monsters aren't afraid of the fire: zombies, skeletons and spiders come out of the woods in waves and attack the camp, so fight them off!
6. **At dawn** the Mossmaw and the monsters left go back into the fog, the screen says "Night 1 survived!" and the next day starts. Every night the waves are bigger.

## The Hushwood

![The Hushwood from above](map/hushwood.png)

A round forest about 250 blocks across: the camp clearing in the middle (orange), a pond and a stream running north, the rocky cliff full of coal in the west, the flower meadow in the south, the great old oak in the east and a dark wall of trees all around. The yellow rings are where the lost hikers wait.

- Everyone plays in **Adventure mode**: an axe chops logs and leaves, a pickaxe mines coal and stone, and you can put down camp things (beds, chests, torches, crafting tables, furnaces, saplings, seeds), but no walls or fences. The fire is what keeps you safe.
- Past the red line the fog pushes you back: "The Hushwood won't let you go further."
- **Nothing runs out:** coal you mine comes back at dawn, and a tree you cut down gets a sapling on its stump at dawn.
- If you die you get a new axe, pickaxe and torches at the fire.

## The Ember

- **Feed it:** use wood, planks, sticks, coal or charcoal on the fire (sneak to put in the whole stack), or just drop them on it. Coal and charcoal burn much longer than wood.
- **It grows:** everything you feed it also fills its level bar. There are 5 levels; a bigger fire has a bigger safe circle, but it also eats fuel faster.
- **If it goes out,** nothing keeps the Mossmaw away. Feed it again and it comes back just as big.
- Near the fire, the bar at the bottom of the screen shows its level, fuel and the night.
- If you die you wake up at the fire with nothing. Your things are where you died, so you can go and get them (if you dare).

## The lost hikers

Four hikers are lost in the Hushwood: the **Lumberjack** by the great old oak, the **Gardener** in the flower meadow, the **Guard** up on the rocky cliff and the **Hunter** on a rock in the stream. The chat tells you roughly where each one is; look for sparkles and listen for them calling. Talk to a hiker (tap or right-click) and it follows you. Bring it inside the fire's light and it stays at camp and helps:

- the **Lumberjack** chops the trees in the tree farm and plants new ones (logs go in the camp chest),
- the **Gardener** grows wheat, carrots and potatoes in the garden (food goes in the chest),
- the **Guard** fights monsters that come into camp (it keeps watch at night and sleeps by day),
- the **Hunter** hunts animals near camp and fishes if there is water close by (food goes in the chest).

Hikers need **food** (keep some in the camp chest), **water** (the well) and **sleep** (their bed at night). A hungry, thirsty or tired hiker works slowly and then stops. Talk to a hiker to see how it's doing. If a hiker gets hurt too badly, it comes back to the fire in the morning. You can name them with a name tag.

## Other commands

- `/emberwood status`: the night, your best, the fire's level and fuel.
- `/emberwood reset`: start over from night 1 at the same camp.
- `/emberwood start`: start a new camp where you stand (only in the Hushwood world).

## Play together (LAN)

The host (PC or iPad) opens the world with **Visible to LAN Players** on (World settings > Multiplayer). Everyone else on the same Wi-Fi goes to **Play > Friends** and joins; the packs download by themselves. Everyone shares one fire and one night counter, and new players start at the camp.

## For grown-ups

- All numbers (day and night length, fuel values, circle sizes, how fast the Mossmaw gets braver) are at the top of `src/config.ts`.
- Build and deploy from the `Minecraft-Mods` folder: `npm run deploy -- Emberwood`, then `/reload` in game.
- The hikers' numbers (how fast they get hungry, how long a job takes) are in `src/config.ts` too, and so are the Adventure rules (what an axe may break, what may be put down) and the kits.
- The map's layout is in `src/hushwood.ts`; `node tools/make-map.mjs` makes the world again (see `map/AGENTS.md`).
