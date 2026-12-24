# Forest survival add-on: design note

**Status:** draft, waiting for answers to the open questions at the end. No code yet.
**Name:** **Emberwood** (folder `Emberwood/`, namespace `ember:`), agreed 2026-12-24.

A co-op survival game mode for the family: everyone plays in one world on the home Wi-Fi (PC or iPad hosts), and together you try to last a set number of nights in a dark forest. It is our own game in the "survive the nights by the campfire" genre, with our own name, creatures, story, map and look.

## The story (short)

The Ember is the last warm fire in the Hushwood, a forest where the fog comes in every night. Your group of campers wakes up by a small campfire, with a few friends missing. Keep the Ember burning, find your friends and survive until the fog lifts for good.

## The core loop

```
DAY:   go out, chop wood, gather, craft, upgrade, look for lost campers
DUSK:  a horn sounds, everyone heads back, feed the fire
NIGHT: stay in the firelight; the Mossmaw prowls just outside it
DAWN:  the night counter goes up; back out again
```

- **Endless nights (agreed 2026-12-24):** there is no last night. You survive as many nights as you can; the night count is shown on screen for everyone, and the world remembers your **best run**. Each night is a little harder than the one before.
- **The Ember** is one special block. It burns down over time; drop or use **wood** on it to feed it.
- **Light = safety.** The fire's light makes a circle around it. The night creature can't come inside the circle. A bigger, better-fed fire makes a bigger circle.
- **The fire goes out** = the Mossmaw can walk right into camp.
- **Upgrading the fire and base** costs wood and things you find: a stone ring, then a brazier, then a great bonfire. Each level burns longer and lights a bigger circle. The base gets a workbench, a storage chest and a simple wall later.

## The night creature: the Mossmaw

A tall, hunched shape made of wet moss, roots and fog, with a wide mouth like a hollow log and two pale green lantern eyes. It moves slowly, makes a low creaking sound like a tree in the wind, and it hates light.

- Only comes out at night, starting at the edge of the forest.
- Walks around the edge of the firelight, watching. If you step out of the light, it chases you.
- Light pushes it back: a torch in your hand makes a small safe bubble, so a quick wood run at night is possible but scary.
- It gets braver each night (faster, closer, longer chases).
- **Getting caught (agreed 2026-12-24):** you die and respawn at the Ember **with nothing**: no tools, no wood, no food. Not gory: a puff of fog and you're gone. Your friends can keep the fire going while you gear up again.

Things the kids can tweak (all numbers at the top of the code): its speed, size, how close it dares to come, how much it hurts, its colour and eyes, and how much braver it gets each night.

**Smaller threats (later or optional):**

- **Wisplings:** little blue floating lights that try to blow out your torches and make the Ember shrink a bit.
- **Bramblers:** low thorny crawlers that come in small groups on later nights. Easy to fight, but annoying.

## Between nights: gathering, crafting, tools

- **Gathering:** wood (the main thing), stone, berries and mushrooms for food, plant fibre for rope.
- **Tools, three tiers:** rough (wood and stone), sturdy, ember-forged. Better axes chop faster, which means more wood before dusk.
- **Crafting:** at a camp workbench. A handful of recipes at first: axe, torch, lantern, bandage, fire upgrade.
- **Food:** you get hungry; berries and cooked mushrooms on the Ember keep you going.

## Side goals: lost campers

- A few **lost campers** (our own characters, each with a colour and a name the kids choose) are hidden around the forest: up a tree, in a cave, behind a waterfall.
- Find one and lead them back to the fire. Each rescued camper gives the camp something: one fixes tools, one makes the fire burn longer, one cooks.
- A lantern-marker (a faint light on the horizon) gives a hint where the next one is.

## How it works in Bedrock

- **One add-on**, Script API `@minecraft/server` 2.12.0 stable like the rest of the repo; no beta APIs.
- **Day and night counter:** the script reads `world.getDay()` and `world.getTimeOfDay()` and keeps the run's state (night number, fire level, fuel, rescued campers) in world dynamic properties, so it survives saving and reloading. Shown with the action bar and a title at dawn ("Night 3 survived!").
- **Short days and nights (Samuel, 2026-12-24):** a day lasts **10 minutes** and a night **5 minutes**, so a full day and night is 15 minutes instead of Minecraft's 20. The script runs the clock itself (`doDaylightCycle` off, `world.setTimeOfDay` a little every second, faster at night), with both lengths as named constants at the top of `src/main.ts`.
- **The Ember's light:** a custom block with `light_emission` and a `fire_level` block state for the upgrades. Fuel goes down on a script timer; the light radius in the script (not just the visual light level) is what keeps the creature out: every second, any Mossmaw inside the radius is pushed out and turned away (`applyKnockback`, then pathing away). A ring of particles shows where the edge is.
- **Custom entities:** the Mossmaw, the campers (and later Wisplings, Bramblers) as our own entity JSON, models and textures, made with art generators like the other add-ons. Vanilla hostile mob spawning is turned off so only our creatures come.
- **Starting a world (first version):** a custom command, `/emberwood start`, run in a new world: it builds the starting camp where you stand, places the lost campers, sets the game rules and resets the counter. `/emberwood reset` starts a run over. Later: a **world template** with a hand-built Hushwood map that installs on the iPad from the release.
- **Co-op over LAN:** the host (PC or iPad) opens the world with the add-on and "Visible to LAN Players" on; others on the same Wi-Fi join from Play -> Friends and the packs download by themselves. Everything is run by the host's script, so all players share one fire and one night counter.
- **Tests:** GameTests for what a script can see: fuel burning down, feeding wood, upgrade levels, light radius pushing the creature out, the night counter, the rescue.

## First playable version

1. `/emberwood start` builds a small camp with the Ember.
2. Feed the Ember with wood; it burns down; light radius grows with fuel.
3. The Mossmaw appears at night and is kept out of the light.
4. Night counter that keeps going, best run remembered; dying sends you back to the fire with nothing.
5. Two fire upgrades.
6. Two lost campers to rescue.

Small enough to play over a weekend, so the kids can tell us what's fun before we add more.

## Later

- Wisplings and Bramblers, nights that keep getting harder, a "big night" every 10 nights with something special.
- More campers, each with a job at camp.
- Tool tiers, more recipes, base walls and traps.
- A hand-made Hushwood world template.
- Difficulty settings (easy / normal / hard).
- Our own music and sounds.

## Open questions for Samuel and the kids

1. ~~**Name**~~ Answered (2026-12-24): Emberwood. Forest name Hushwood still open.
2. ~~**The creature**~~ Answered (2026-12-24): the Mossmaw as described.
3. ~~**How many nights**~~ Answered (2026-12-24): no set number; endless, beat your best.
   - **Still open: when does a run end?** Does it ever end and go back to night 1 (the Ember goes out completely, or everyone dies in the same night), or go on until you type `/emberwood reset`?
4. ~~**Getting caught**~~ Answered (2026-12-24): you die and respawn at the fire with nothing.
   - **Still open: your lost stuff.** Dropped where you died so you can go back for it (normal Minecraft), or gone for good?
5. ~~**Day length**~~ Answered (2026-12-24): days 10 minutes, nights 5 minutes.
6. **Lost campers:** what are they called and what do they do once rescued? (Or lost animal friends instead of campers?)
7. **Starting a game:** a command in any new world is fine for now, or should the first version already come as a ready-made map?
