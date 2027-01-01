# Emberwood: design note

**Status:** agreed with Samuel and the kids 2026-12-24. No code yet.
**Name:** **Emberwood** (folder `Emberwood/`, namespace `ember:`). The forest is **the Hushwood**.

A co-op survival game mode for the family: everyone plays in one world on the home Wi-Fi (PC or iPad hosts), and together you live through as many nights as you can in a dark forest. It is our own game in the "survive the nights by the campfire" genre, with our own name, creature, characters, story, map and look.

## The story (short)

The Ember is the last warm fire in the Hushwood, a forest where the fog comes in every night and the Mossmaw walks in it. You wake up by a small campfire. Four hikers got lost in the woods; find them, bring them back, and together turn the little fire into a camp that can hold out night after night.

## The core loop

```
DAY   (10 min): chop wood, mine coal, gather, craft, find lost hikers
DUSK:           a horn sounds, everyone heads back, feed the fire
NIGHT  (5 min): stay in the firelight; the Mossmaw prowls just outside it
DAWN:           the night counter goes up; back out again
```

- **Endless:** there is no last night. The night counter just keeps going (shown on screen for everyone), and each night is a little harder than the one before. `/emberwood reset` starts over from night 1.
- **The Ember** is one special block in the middle of camp. It burns down over time; feed it **wood, coal or charcoal**.
- **The fire keeps the Mossmaw away.** Its light makes a safe circle the Mossmaw can't enter. A bigger fire makes a bigger circle.
- **Night raids (Samuel, 2026-12-24):** ordinary monsters aren't afraid of the fire. Through the night, waves of zombies, skeletons and spiders come out of the woods and attack the camp, bigger every night. Players and the Guard fight them off.
- **The fire goes out:** nothing protects you any more. The Mossmaw walks right into camp until you get it burning again. The game doesn't end; it just gets very scary.
- **The fire levels up** from what you feed it. Every log, plank, coal and charcoal also fills a level bar; coal and charcoal count for more. Each level makes the circle bigger, but a bigger fire also **eats fuel faster**, so keeping a high-level fire going takes more wood and coal.
- **Relighting:** when the fire goes out it **keeps its level**. Feed it again and it comes back just as big (and just as hungry).
- **Dying:** you respawn at the Ember with nothing. Your things drop where you died, so you can go back and pick them up (if you dare).

## The night creature: the Mossmaw

A tall, hunched shape made of wet moss, roots and fog, with a wide mouth like a hollow log and two pale green lantern eyes. It moves slowly, makes a low creaking sound like a tree in the wind, and it hates light.

- Only comes out at night, from the edge of the forest.
- Walks around the edge of the firelight, watching. If you step out of the light, it chases you.
- A torch in your hand makes a small safe bubble, so a quick wood run at night is possible but scary.
- **There is only one, and it can't be hurt** (Samuel, 2026-12-24). Light and fire scare it: hit it with a torch and it jumps back.
- It gets a little faster every few nights.
- Not gory: when it catches you, a puff of fog and you're back at the fire.

Things the kids can tweak (all numbers at the top of the code): its speed, size, how close it dares to come, how much it hurts, its colour and eyes, and how much braver it gets each night.

It is the only new monster for now. The normal Minecraft monsters raid the camp at night instead (see the core loop).

## Gathering and crafting

- **Gathering:** wood (the main thing), coal, stone, food from animals and crops.
- **Crafting:** normal Minecraft crafting and tools. Emberwood adds the few things it needs (the Ember, a hiker's camp spot, maybe a lantern).

## The lost hikers

Four hikers are lost in the Hushwood: stuck in a cave, up a tree, on a rock in a river, deep in the woods. Find one, free them, and they follow you back to the fire. Each has their own colour, look and job at camp:

| Hiker | Job at camp |
|---|---|
| **Lumberjack** | Chops the trees in the camp's tree farm and plants new saplings. Logs go into the camp chest |
| **Gardener** | Tends the camp garden: plants and harvests crops. Food goes into the camp chest |
| **Guard** | Carries a sword, fights monsters that come near camp and defends it |
| **Hunter** | Hunts rabbits, pigs, cows and sheep for food, and fishes when there is water near camp |

The kids name them.

**Hikers live like you do.** They need **food** (from the camp chest), **water** (a well or water near camp), **a bed** each to sleep in at night and **the fire** to stay safe. A hiker who is hungry, thirsty or tired works slowly and then stops until they're looked after. They can get hurt by the Mossmaw and other monsters; a hiker who dies comes back at camp the next morning.

Rescuing all four turns the camp from "just surviving" into a little working town, which is what makes the later nights possible.

## How it works in Bedrock

- **One add-on**, Script API `@minecraft/server` 2.12.0 stable like the rest of the repo; no beta APIs.
- **Day and night:** a day lasts 10 minutes and a night 5. The script runs the clock itself (`doDaylightCycle` off, `world.setTimeOfDay` a little every second, faster at night), with both lengths as named constants. It counts nights and keeps the camp's state (night number, fire level, fuel, rescued hikers and their needs) in world dynamic properties, so it survives saving. Action bar shows the fire's fuel and level; a title at dawn says "Night 3 survived!".
- **The Ember:** a custom block with `light_emission` and a `fire_level` block state. Fuel goes down on a script timer. The safe circle is worked out by the script, not by the light level: a Mossmaw inside the radius is pushed out (`applyKnockback`); other monsters may come in. A ring of particles shows where the edge is.
- **The Mossmaw and the hikers:** our own entities (JSON, models, textures from art generators, like the other add-ons). The Guard and Hunter use Minecraft's own mob behaviours (attack nearby monsters, hunt nearby animals, stay near home). The Lumberjack and Gardener try Minecraft's farmer behaviours first, with the script doing the chopping, planting and harvesting in their plot if those don't work for our own mobs.
- **Hiker needs:** food, water and rest as entity properties the script lowers over time and refills when a hiker eats from the chest, drinks at the well or sleeps in their bed at night; their work speed follows them. A dead hiker is put back at camp by the script at dawn.
- **Starting a game:** in the Hushwood world (below) the game starts by itself when the first player arrives: it builds the starting camp (Ember, chest, tree farm and garden plots) in the middle, hides the four hikers at their hideouts, sets the game rules (items drop on death, respawn at camp) and resets the counter. `/emberwood start` and `reset` still work there, and only there.

## The Hushwood map (Samuel, 2027-01-01)

Emberwood is played in its own world, not dropped somewhere random in a normal one: **one map first**, medium size, in **Adventure mode**.

- **The map:** a round forest about 250 blocks across (`Emberwood/map/`, layout in `Emberwood/src/hushwood.ts`), generated from a fixed seed by `tools/make-map.mjs` on Bedrock Dedicated Server and shipped as a world template, `Emberwood.mctemplate` (the iPad imports it; Create New > Templates). Rolling oak, birch, spruce and dark oak forest; the camp clearing in the middle; a pond next to camp (the Hunter fishes in it) and a stream running north; a rocky cliff with coal to the west; a great old oak, a flower meadow, the cliff top and a rock in the stream for the four hikers' hideouts; a dense dark treeline ring at the edge. Outside it there is nothing (a void world) and fog.
- **The edge:** past the edge radius players, hikers, the Mossmaw and raiders are pushed back, with fog puffs and "The Hushwood won't let you go further." The Mossmaw and raids always come out inside it.
- **Adventure mode:** everyone is in Adventure (on joining, respawning and at the start). Players put down **camp things only**: beds, chests, torches, crafting table, furnace, saplings, seeds; **no walls or fences**. The fire stays the real protection. Axes break logs and leaves, pickaxes coal ore and stone. A stamper writes these permissions on known items about once a second (crafted and picked-up items have none). A start kit and a respawn kit (axe, pickaxe, torches): dying still loses everything else.
- **Fuel grows back:** the map is finite, so mined coal ore comes back at dawn and a wild tree cut to its stump gets a sapling there at dawn; the Lumberjack's tree farm plants by itself.
- **Emberwood worlds only:** the generator marks the world; anywhere else `/emberwood start` says how to get the Hushwood.
- **Co-op over LAN:** the host (PC or iPad) opens the world with "Visible to LAN Players" on; others on the same Wi-Fi join from Play -> Friends and the packs download by themselves. The host's script runs everything, so all players share one fire and one night counter.
- **Tests:** GameTests for what a script can see: fuel burning down, feeding wood and coal, levelling up, the circle pushing mobs out, the fire going out, the night counter, freeing a hiker, each hiker's job, hikers eating, drinking and sleeping, a dead hiker coming back at dawn.

## First playable version

1. `/emberwood start` builds the camp.
2. The Ember: burns down, fed with wood, coal and charcoal, levels up, safe circle grows; goes out and leaves you unprotected.
3. 10-minute days, 5-minute nights, night counter, a little harder every night.
4. The Mossmaw.
5. The four lost hikers, rescued and working at camp.

The hikers are the biggest piece; if it gets long, they come in two steps (Guard and Lumberjack first, Gardener and Hunter next).

## Later

- More monsters, a "big night" every 10 nights.
- More fire looks per level (stone ring, brazier, great bonfire).
- Base walls, traps, upgrades for the hikers.
- More maps (a set of worlds to pick from); bigger ones.
- Difficulty settings (easy / normal / hard).
- Our own music and sounds.

## Answered (2026-12-24)

Name Emberwood, forest the Hushwood; the Mossmaw as described and the only new monster for now; no set number of nights; days 10 minutes, nights 5; die and respawn at the fire with nothing, your things can be picked up again; the fire going out leaves you unprotected, the fire levels up with wood, coal and charcoal; four lost hikers with jobs; a command to start for now; the fire keeps its level when relit but higher levels burn fuel faster; hikers can get hurt and come back at camp the next morning; hikers need food, water, a bed and the fire.

## Still open

- Should **players** get a water bar too, or is water only something the hikers need? (Can be decided while building.)
