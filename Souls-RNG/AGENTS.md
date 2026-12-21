# Minecraft-Mods/Souls-RNG

**What:** "Souls RNG" (namespace `elem`): elemental super powers held in the hand. Fourteen elements: **fire**, **ice**, **wind**, **poison**, **lightning**, **water**, **earth**, **nature**, **light**, **shadow**, **lava**, **crystal**, **void**, **soul**. Each has a stream (hold use), a special (sneak + use), hand particles, a flying jet and a trail. An element can also have a **weapon** that gives the same powers (so far: the Fire Sword, see **Weapons**). Each element has its own script file (`src/elements/<id>.ts`), art file (`art/elements/<id>.mjs`) and pack files; see **Adding an element**.
**Why:** The user asked on 2026-12-20 for an elemental super powers pack for the kids, starting with "a consistent stream of fire from my hand" and "a fire ball as well".
**Name:** renamed from "Elemental Powers" to "Aura RNG" on 2026-12-20, then to **Souls RNG** on 2026-12-21 (folder `Aura-RNG/` -> `Souls-RNG/`, `aura_preview.png` -> `souls_preview.png`, creative groups "Souls Chestplates/Pants/Boots"), both special requests from the kids. Only names changed (folder, pack names, docs); the namespace `elem:`, item ids and pack UUIDs stayed, so worlds keep their items.
**Status:** active. Fire works in game (2026-12-20). Ice, Wind, Poison, Lightning and Water (added 2026-12-20, the user asked for "more auras (elements)"): **work in game** ("working well enough", 2026-12-20; looks still being tuned). **Capes** (six hooded capes, one per element, the user asked 2026-12-20): built, held-in-hand fix and own creative group verified in game; **moved to the helmet slot 2026-12-20: built, work in game (2026-12-21)**. **Armour** (chestplate, pants, boots per element) and **glowing eyes** (user asked 2026-12-20: "create boots, pants, chest, and a way to make your avatar's eyes change color with the element"): **work in game (2026-12-21)**. **Block effects** (optional, world setting `blockeffects`, off by default; user asked 2026-12-21: "add effects from each element when used. fire would set things on fire, ice would freeze or put snow on blocks, poison would leave slime"): **work in game (2026-12-21)**: fire (also on plants), ice, poison puddles confirmed after two ground-check fixes; wind, lightning and water block changes not checked one by one. **Earth, Nature and Light** (added 2026-12-21, the user asked; built in parallel by three helpers after the per-element split, each element in its own files): **work in game (2026-12-21)** ("All three work": powers, gear and block effects confirmed as a whole, not detail by detail; see Untested assumptions). **Shadow, Lava and Crystal** (added 2026-12-21, the second batch, again built by three helpers in parallel with `--try <id>` for the art; Shadow's special is a **black hole**, which the user's son asked for, in place of a teleport idea, see Ideas / later): **work in game (2026-12-21)** ("All three work", confirmed as a whole). Crystal's hand effect was changed the same day at the user's request ("more of a glowing, wispy animation instead of images of a crystal"): glowing pink-lilac wisps instead of amethyst shard sprites; the user confirmed it looks good. **Void** (added 2026-12-21, the teleport element from Ideas / later: the user chose a separate element; built by one helper): blink, swap and **warp pads**; **works in game (2026-12-21)** ("Works", confirmed as a whole). **Wind tornado** (2026-12-21, the user asked for "a small tornado that causes damage to mobs and can blow away mobs and debris" instead of the wind ball's pop): **works in game** ("Works", 2026-12-21). **Soul** (added 2026-12-21, the user asked for it; the power the add-on is named after: a soul fire stream that drains health back to you, and **spirit wolves** made of particles that hunt mobs; built by one helper): **works in game** ("I love this", 2026-12-21; flying is not invisible, Shadow keeps that). **Ice rework to ice instead of snow** (2026-12-21, the user asked: "the powers should be more about ice rather than snow", ahead of an icicle spear): ice shard stream, a thrown **icicle** that shatters and leaves mobs iced over, ice crystal hand / fly / trail / landing particles, icy sounds, no more snow layers, ice recipes, icicle art: **works in game** ("Works", 2026-12-21). Version follows the repo version (`package.json`).

## Items

| Item | What it does | Recipe |
|---|---|---|
| `elem:fire_power` Fire Power | Hold use: flame stream. Sneak + use: fireball. Hold jump in the air: fly. Leaves a fire trail when moving. Holding it gives Fire Resistance | Crafting table: blaze powder top, left and right, fire charge in the middle, gold ingot below -> 1 |
| `elem:ice_power` Ice Power | Stream: ice shards and cold mist (1 freezing damage, Slowness III 3 s, puts out burning mobs, players and pets). Special: a thrown icicle that shatters, blast radius 4: 4 freezing damage, Slowness IV 6 s, Weakness 6 s; hit mobs show an ice shell while slowed. Ice crystals and cold mist at the hands, frost crystal trail | Ice top, left and right, packed ice in the middle, gold ingot below -> 1 |
| `elem:wind_power` Wind Power | Stream: gust, no damage, pushes mobs away (1.2 + lift 0.25). Special: wind ball (vanilla wind charge look); where it lands a **tornado** touches down for 6 s: 4 blocks tall, drifts slowly along the throw direction over the ground, pulls mobs within 4 in, spins and lifts them (1 damage every half second near the middle), flings them out at the top and at the end; dropped items and xp orbs swirl too. One per player (a new throw ends the old one). Little white swirls at the hands and as trail. No holder effect | Feathers top, left and right, breeze rod in the middle, gold ingot below -> 1 |
| `elem:poison_power` Poison Power | Stream: toxic cloud (1 magic damage, Poison I 4 s). Special: poison ball (slimeball look), radius 4.5: 3 damage, Poison II 8 s, Nausea 8 s. Holding it cures you of Poison. Green bubbles at the hands and as trail | Spider eyes top, left and right, poisonous potato in the middle, gold ingot below -> 1 |
| `elem:lightning_power` Lightning Power | Stream: electric arc, range 5, 3 damage per hit. Special: **no projectile**, a lightning strike where you look (up to 40 blocks): a particle bolt, 8 damage in radius 3, thunder. No real lightning bolt unless `REAL_LIGHTNING`. Sparks at the hands and as trail | Copper ingots top, left and right, lightning rod in the middle, glowstone dust below -> 1 |
| `elem:water_power` Water Power | Stream: water jet (1 damage, +4 to blaze and magma cubes, small push, puts out anything burning, friends too). Special: water ball, radius 4: 3 damage (+4 fire mobs), push back, puts out fires. Holding it gives Water Breathing. Drips at the hands, splashes as trail | Kelp top, left and right, lapis lazuli in the middle, gold ingot below -> 1 |
| `elem:earth_power` Earth Power | Stream: pebble blast, range 6, 2 damage, small push back (0.6 + lift 0.15). Special: **no projectile**, three **stone pillars** burst from the ground where you look (up to 16 blocks; one there, one 2 blocks to each side): mobs within 1.6 of a pillar take 4 damage and are thrown up (lift 1.0, push 0.3), once per cast; cooldown 2.5 s. With `blockeffects` real pillar blocks rise (see Block effects). Dust at the hands and as trail. No holder effect | Flint top, left and right, cobblestone in the middle, gold ingot below -> 1 |
| `elem:nature_power` Nature Power | Stream: leaves and vines (1 thorns damage, Slowness II 3 s, pulls mobs gently toward you (0.35) unless closer than 2.5); friends (players, pets) in it get Regeneration II 3 s if they have none. Special: **seed ball** (`elem:nature_ball`, own seed-pod texture), radius 4: 3 thorns damage, Slowness VII 4 s (rooted), friends in the radius get the same Regeneration. Holding it: Regeneration I 5 s about every 10 s while hurt (about a heart per 10 s). Leaves at the hands and as trail | Bone meal top, left and right, oak sapling in the middle, gold ingot below -> 1 |
| `elem:light_power` Light Power | Stream: light beam (1 magic damage, **+3 to undead**, which also burn 2 s); friends in it get half a heart back per hit. Special: **no projectile**, a **radiant flash** around you, radius 6: 2 magic damage (+6 undead, burn 4 s), Blindness 5 s, Weakness I 5 s; you get Regeneration II 4 s and friends nearby Regeneration I 3 s; cooldown 4 s. Holding it gives Night Vision. Light motes at the hands (with a glowing core) and as trail | Glowstone dust top, left and right, sunflower in the middle, gold ingot below -> 1 |
| `elem:shadow_power` Shadow Power | Stream: shadow smoke (1 magic damage, Blindness 4 s). Special: **black hole orb** (`elem:shadow_orb`, own black-ball texture, speed 1.3) opens a **black hole** where it lands (its middle 1 block above the hit; 0.6 below a ceiling) for 5 s: every 2 ticks it pulls mobs within 8 toward the middle (`applyKnockback`, 0.15 at the edge up to 0.5 near the middle, never more than 30% of the distance left, a little lift), and dropped items and xp orbs (`applyImpulse`, never destroyed: they gather under the middle); mobs in the core (1.5 sideways) take 2 magic damage every 10 ticks; then it **collapses**: 3 magic damage in radius 6, mobs thrown outward (push 2, lift 0.7). Cooldown 6 s (longer than a hole lasts); one hole per player (a new one makes the old collapse at once). Flying with it makes you **invisible** (Invisibility, ends on landing). Purple wisps at the hands, shadow trail | Ender pearls top, left and right, obsidian in the middle, gold ingot below -> 1 |
| `elem:lava_power` Lava Power | Stream: heavy lava blobs, range 5, 3 damage (cause `lava`) + burn 2 s. Special: **no projectile**, an **eruption** from the ground where you look (up to 16 blocks): ash and a rumble, 5 ticks later the lava bursts: 6 lava damage + burn 4 s in radius 3.5, mobs thrown up and out (lift 0.7, push 0.4); cooldown 3 s. With `blockeffects` it leaves `elem:magma_pool` blocks (see Block effects). Holding it gives Fire Resistance (world setting `fireresistance`, like Fire). Embers at the hands (with a glowing core), embers when flying, lava trail | Magma cream top, left and right, magma block in the middle, gold ingot below -> 1 |
| `elem:crystal_power` Crystal Power | Stream: amethyst shard spray, range 8, 2 damage (`entityAttack`) and a chime on each mob hit. Special: **crystal ball** (`elem:crystal_ball`, own faceted-gem texture, speed 1.6, cooldown `BALL_COOLDOWN_SECONDS`), radius 3.5: 4 damage, Slowness VII 4 s (rooted, like the seed ball) and a ring of crystal shards around each caged mob, renewed every second while rooted. With `blockeffects` a real cage of `elem:crystal_cage` blocks grows around each rooted mob, and the spray grows amethyst on stone (see Block effects). No holder effect. Glowing pink-lilac wisps at the hands with a pulsing glow in the middle (since 2026-12-21), sparkles as trail | Amethyst shards top, left and right, amethyst block in the middle, gold ingot below -> 1 |
| `elem:void_power` Void Power | The **teleport** element. Stream: rift beam (1 magic damage); each hit has a 25% chance to make the mob **blink** to a random safe spot within 4 sideways and 2 up or down (never the ender dragon or the wither). Special: **no projectile**, instant, cooldown 2 s: looking at a mob within 16 (before any wall) you **swap places** with it; else you **blink** up to 16 blocks where you look onto a safe spot (stops 0.5 before walls and water); no safe spot (or closer than 1.5) = fizzle. **No fall damage** while holding it and for 6 s after a blink, swap or pad trip. With `blockeffects` each blink leaves a linked pair of **warp pads** (see Block effects). Teal motes at the hands (spinning, with a glowing core), teal starry trail | Ender eyes top, left and right, diamond in the middle, gold ingot below -> 1 |
| `elem:soul_power` Soul Power | Stream: ghostly soul fire (vanilla soul fire flame sprite; 1 magic damage); each hit **drains**: you get 0.5 health back (`SOUL_STREAM_DRAIN`), at most 1 per second from the stream (`SOUL_STREAM_DRAIN_MAX_PER_SECOND`), with rising cyan sparkles on you. Special: **no projectile**, instant, cooldown 2 s: **spirit wolves**, three ghost wolves made of soul fire particles (not entities) appear around you with a low wolf whine; they run along the ground (0.45 blocks per tick) to the nearest mobs `canHurt` allows within 16 blocks of you, spreading over different mobs, and **bite**: 3 magic damage, a small push, a low bark, and you get 1 health back. Each wolf lasts 8 s or 3 bites, then fades in a puff of souls; with no mob they circle you. One pack per player (a new cast sends the old one away). No holder effect. With `blockeffects` the stream makes soul sand and soul fire (see Block effects). Soul fire wisps at the hands (with a faint glowing core), soul flame trail | Soul sand top, left and right, soul lantern in the middle, gold ingot below -> 1 |
| `elem:fire_sword` Fire Sword (added 2026-12-21) | A real sword (6 attack damage, never breaks, enchantable like a sword) that **also gives every Fire power**, exactly like holding Fire Power. See **Weapons** | Crafting table, one column: Fire Power on top, diamond in the middle, stick below -> 1 |

Creative inventory: Equipment tab. Stack size 1, rare (aqua) name, no enchant glint: each item is a small icon (flame, three icicles, whirlwind, bubbles, bolt, droplet, boulder, sprout with a flower, little sun, a tiny black hole with a violet ring, a glowing magma drop, a small crystal cluster, a starry teal-rimmed rift, a small pale cyan soul flame) in an otherwise transparent 16x16, so in your hand it looks like you hold the element (2026-12-20).
Why an item: Bedrock can't detect "use with an empty hand", so the power lives in an item. It has `hand_equipped: false`, so it's held like a small item (a flame in the hand) rather than like a tool.

## Weapons (added 2026-12-21)

Status: **Fire Sword (added 2026-12-21): **works in game** ("Works", 2026-12-21): looks, name, powers and `/elem:suit fire` giving it. A world opened before the item was deployed showed it invisible with no name and no powers until the world was reopened (`/reload` doesn't load new items).** The user's idea (2026-12-21): every power gets its own weapon, a second item that gives **exactly the same powers** as the power item, so you can fight with the weapon and still have every power, or hold nothing but the power item. Fire is first; the other thirteen follow the checklist below. The power items stay as they are.

- **Same powers:** holding `elem:fire_sword` = holding `elem:fire_power` for everything: stream (hold use), special (sneak + use), flying, trail, landing splash, hand particles, Fire Resistance, eye colour, cape match bonus, full armour set bonus. `/elem:suit fire` gives no extra Fire Power when the sword is already in the hand.
- **One lookup:** `src/core/items.ts` keeps a table item id -> element id (every `elem:<id>_power` plus every `Element.weapon`), filled once by `registerElementItems(ELEMENTS)` at the top of `main.ts`. Every "which element is held?" check goes through `elementOfItemId(typeId)`: `elementOfItem` / `heldElement` in `main.ts` (stream start, stream stop when switching item, flying, trail, landing splash, hand particles, holder effect, full set bonus, cape bonus, `/elem:suit`) and `holdsVoid` in `elements/void.ts` (no fall damage). The tap / sneak path (`onUse` of the `elem:power` custom component) reads the element from the item JSON, and the weapon carries the same component. Client side, the eye colour Molang in every cape attachable lists the weapon next to the power item.
- **The sword item** (`packs/BP/items/fire_sword.json`, format 1.26.70): the power item's components (`use_modifiers` 3600 s, `elem:power` `{ "element": "fire" }`, max stack 1, rare, no off hand) plus sword components as on the Ninja Pack katanas (which work in game): `hand_equipped` true (held like a tool), `minecraft:damage` 6 (iron sword level), `can_destroy_in_creative` false, `enchantable` slot `sword` value 14 (Sharpness, Fire Aspect... at a table or anvil), tag `minecraft:is_sword`. **No `minecraft:durability`**, so it never breaks (and needs no `repairable`). Attack (left click / tap a mob) swings and hits like a sword; use (right click / long press) starts the stream.
- **Look:** a short gladius, `textures/items/fire_sword.png` drawn by `art/elements/fire.mjs` (`weapon: "sword"`, `weaponIcon()`, grid `SWORD`): gold pommel with a red gem, leather grip, short gold crossguard, broad leaf-shaped glowing blade with a yellow centre line and flame licks. Held diagonally like vanilla swords (`hand_equipped`).
- **Menu:** creative group "Souls Weapons" (`elem:weapons`, icon `elem:fire_sword`) in the Equipment tab.
- **Recipe:** shaped, one column: `elem:fire_power` / `minecraft:diamond` / `minecraft:stick` -> 1 (`packs/BP/recipes/fire_sword.json`, unlocked by Fire Power). Custom items as ingredients: Fish Weapons' Swordfish Blade already uses `fishy:cod_sword`.

### Adding a weapon for another element (checklist)

- [ ] `src/elements/<id>.ts`: set `weapon` to the weapon's item id `elem:<id>_<weapon>` (e.g. `elem:ice_spear`; fire writes `${NS}:fire_sword`). Nothing else in the script.
- [ ] `packs/BP/items/<id>_<weapon>.json`: copy `fire_sword.json`; change identifier, display name, icon, `"elem:power": { "element": "<id>" }`; keep `menu_category` group `elem:weapons`. Tune `minecraft:damage` and the `enchantable` slot for the weapon kind (`sword`, `axe`, `melee_spear`...).
- [ ] `packs/BP/recipes/<id>_<weapon>.json`: the element's power + a material + stick (pick inputs no other recipe uses; run the recipe clash check).
- [ ] `art/elements/<id>.mjs`: `weapon: "<weapon>"` and `weaponIcon()` (16x16, diagonal like vanilla tools); run `node Souls-RNG/art/make-textures.mjs` (writes `textures/items/<id>_<weapon>.png` and the preview's weapon row).
- [ ] `packs/RP/textures/item_texture.json`: `elem_<id>_<weapon>`; `packs/RP/texts/en_US.lang`: `item.elem:<id>_<weapon>`.
- [ ] `packs/BP/item_catalog/crafting_item_catalog.json`: the id in the `elem:weapons` group.
- [ ] **Every** `packs/RP/attachables/*_cape.json`: add `'elem:<id>_<weapon>'` to that element's `query.is_item_name_any('slot.weapon.mainhand', 'elem:<id>_power', ...)` step (eye colour).
- [ ] Docs: the Items table and this section, `README.md`, the sub-folder `AGENTS.md` lists. Build, check, deploy, test, commit.

## Capes (added 2026-12-20)

The user asked for "a cape with a hood for the character to wear that matches each element".

| Item | Look | Recipe (crafting table, `" W "`, `"WXW"`, `"WXW"` -> 1) |
|---|---|---|
| `elem:fire_cape` Fire Cape | Red, flames rising from the hem, sparks; orange trim | 5 red wool + 2 blaze powder |
| `elem:ice_cape` Ice Cape | Light blue, icicles hanging from the top, an ice crystal in the middle, a jagged ice hem; white trim, cyan highlights | 5 light blue wool + 2 ice |
| `elem:wind_cape` Wind Cape | Pale grey-white, three grey gusts and a curl; grey trim | 5 white wool + 2 feathers |
| `elem:poison_cape` Poison Cape | Green with bubbles, purple hem with drips, purple trim | 5 green wool + 2 spider eyes |
| `elem:lightning_cape` Lightning Cape | Navy with the Lightning Power bolt, gold zig-zag hem and trim | 5 blue wool + 2 copper ingots |
| `elem:water_cape` Water Cape | Blue with rows of waves; light blue trim | 5 cyan wool + 2 kelp |
| `elem:earth_cape` Earth Cape | Brown with grey stone layers (strata) and pebbles, pebbled hem; tan trim | 5 brown wool + 2 flint |
| `elem:nature_cape` Nature Cape | Leafy green, a climbing vine with leaves, little pink flowers, leaf-point hem; light green trim | 5 lime wool + 2 wheat seeds |
| `elem:light_cape` Light Cape | White with a golden eight-ray sun, gold hem with a light band; gold trim | 5 yellow wool + 2 glowstone dust |
| `elem:shadow_cape` Shadow Cape | Black with a violet swirl (a little galaxy) and star specks, dark violet hem with a violet line; violet trim | 5 black wool + 2 ender pearls |
| `elem:lava_cape` Lava Cape | Black / dark red crust with glowing orange cracks, lava dripping up from a molten hem; orange trim | 5 orange wool + 2 magma cream |
| `elem:crystal_cape` Crystal Cape | Magenta with three faceted crystals with white glints, sparkles, a jagged crystal hem; lilac trim | 5 magenta wool + 2 amethyst shards |
| `elem:void_cape` Void Cape | Starry black with teal stars, a swirling teal galaxy hem; teal trim | 5 cyan wool + 2 ender eyes |
| `elem:soul_cape` Soul Cape | Dark blue with pale soul flames rising from the hem and two little ghost souls; soul cyan trim | 5 light blue wool + 2 soul torches |

- **Item:** **helmet slot** (`minecraft:wearable` `slot.armor.head`, since 2026-12-20; it was the chest slot, which the new chestplates need), protection 2 (like a helmet), durability 1000, repair with its wool, no enchanting, no glint, stack 1, rare. Equipment tab, own **Capes** group (`elem:capes`, `packs/BP/item_catalog/`; user asked 2026-12-20). One item = hood + cape; it takes the helmet's place. The cape bone is parented to `body` by name, so it still hangs from the shoulders although the item sits in the head slot.
- **How it's drawn:** attachable per cape (`packs/RP/attachables/<element>_cape.json`, format 1.10.0) with one shared custom geometry `geometry.elem_cape` (`packs/RP/models/entity/elem_cape.geo.json`, generated by `art/make-textures.mjs`). Bones named `body` and `head` match the player's bones, so the game moves them with the player, exactly how vanilla armor (`geometry.humanoid.armor.*`) and the **elytra** (custom geometry `geometry.elytra`: a `body` bone with two wing child bones, animated) attach. Our cubes hang on child bones `elem_cape` (parent `body`, pivot at the top edge so it can swing; 10x16x1 just behind the back) and `elem_hood` (parent `head`; top, back, sides and a forehead rim, 1.5 px around the head, open face). Textures `textures/models/armor/<element>_cape.png` (64x64). `parent_setup` `variable.helmet_layer_visible = 0.0;` (like a vanilla helmet; was the chest one before the slot move). Material `armor`. A second render controller draws the glowing eyes (see Eyes below).
- **Swing:** `animation.elem.cape.swing` (`packs/RP/animations/`) rotates `elem_cape` backwards: 6 degrees at rest, up to +40 with walking/running speed (`query.modified_move_speed`), +22 in the air, +22 sneaking, a small flutter; clamped 0-80.
- **Held vs worn:** each attachable has `"item": { "elem:<e>_cape": "query.is_item_name_any('slot.armor.head', 'elem:<e>_cape')" }` (was `slot.armor.chest`, which worked in game), so the hood-and-cape model is used only while the cape is worn; held in the hand, no attachable matches and the flat icon shows. Without it the whole cape model was drawn in your hand (seen 2026-12-20). No first-person hiding: `c.is_first_person` is **not available** in an attachable render controller's `part_visibility` (content log: "unhandled request for unknown variable 'context.is_first_person'", 2026-12-20); worn body/head pieces are not drawn in first person anyway.
- **Bonus** (`CAPE_MATCH_BONUS`, on): only when the cape matches the power in your hand (Fire Cape + Fire Power, ...): flying forward is 15% faster (`CAPE_FLY_SPEED_BONUS` 1.15: 0.7 -> 0.805 blocks/tick) and the trail is twice as thick (a bit every tick instead of every 2). Nothing else: no extra damage or protection. The script reads the cape from `EquipmentSlot.Head`.

## Armour (added 2026-12-20, works in game)

42 items: `elem:<element>_chestplate`, `elem:<element>_pants`, `elem:<element>_boots` for fire, ice, wind, poison, lightning, water, earth, nature, light, shadow, lava, crystal, void, soul ("Fire Chestplate", "Fire Pants", "Fire Boots", ...). With the cape (hood) they make a full four-piece superhero suit.

| Piece | Slot | Protection | Recipe (crafting table, W = element wool, X = element ingredient) |
|---|---|---|---|
| Chestplate | `slot.armor.chest` | 6 (iron) | `"W W"`, `"WXW"`, `"WWW"`: 7 wool + 1 ingredient |
| Pants | `slot.armor.legs` | 5 (iron) | `"WXW"`, `"W W"`, `"W W"`: 6 wool + 1 ingredient |
| Boots | `slot.armor.feet` | 2 (iron) | `"W W"`, `"X X"`: 2 wool + 2 ingredients (soles) |
| (Cape, for comparison) | `slot.armor.head` | 2 | `" W "`, `"WXW"`, `"WXW"`: 5 wool + 2 ingredients |

Wool / ingredient per element (same as the capes): fire red wool + blaze powder, ice light blue wool + ice, wind white wool + feather, poison green wool + spider eye, lightning blue wool + copper ingot, water cyan wool + kelp, earth brown wool + flint, nature lime wool + wheat seeds, light yellow wool + glowstone dust, shadow black wool + ender pearl, lava orange wool + magma cream, crystal magenta wool + amethyst shard, void cyan wool + ender eye (cyan wool like water, other ingredient), soul light blue wool + soul torch (light blue wool like ice, other ingredient). Every shape is different, so no two recipes have the same inputs.

- **Item:** durability 800, repair with its wool (200 per wool), no enchanting (like the capes), no glint, stack 1, rare, tag `minecraft:is_armor`. Full set = 15 protection, like iron.
- **Creative:** Equipment tab, own groups via the item catalog: `elem:chestplates` "Souls Chestplates", `elem:pants` "Souls Pants", `elem:boots` "Souls Boots" (icon = the fire piece; names in `en_US.lang`). Capes keep `elem:capes` "Capes".
- **How it's drawn:** the proven Ninja-Pack / vanilla armour approach: attachable per item (`packs/RP/attachables/<element>_<piece>.json`), vanilla geometry `geometry.humanoid.armor.chestplate` / `.leggings` / `.boots`, `controller.render.armor`, materials `armor` / `armor_enchanted`, `parent_setup` hides the vanilla layer (`chest_` / `leg_` / `boot_layer_visible`). Textures `textures/models/armor/<element>_armor_1.png` (chestplate: body + arms; boots: bottom 6 rows of the legs + sole) and `_armor_2.png` (pants: waist + legs), 64x32 classic armour layout. Format 1.10.0 with an `item` condition for its own slot (`query.is_item_name_any('slot.armor.chest', 'elem:<e>_chestplate')`, legs, feet), so a held piece shows its icon.
- **Look** (drawn by `art/gear.mjs`, colours and emblem from each `art/elements/<id>.mjs`: `cape`, `capePattern`, `emblem`): chestplate = suit colour with a superhero **shield emblem** (`SHIELD` + the element's `emblem`: flame, ice crystal, gusts, bubbles, bolt, droplet, mountain, leaf, sun, crescent moon, volcano, cut gem, ring portal with a star, a little ghost soul) on a dark lining-coloured badge with a trim edge, trim belt with a bright buckle, side stripes, the cape pattern on the back, sleeves with shoulder trim and trim gloves with a bright cuff. Pants = waistband, the cape's pattern wrapped around the legs (flames, icicles, gusts, bubbles, zig-zags, waves, rock layers, vines, sun rays, galaxy swirl and stars, glowing cracks, crystals, teal stars and swirl, soul flames and ghosts), a stripe down each side. Boots = trim colour with a bright cuff, a row of studs, a toe shine and a dark sole.
- **Full set bonus** (`FULL_SET_BONUS`, on): cape + chestplate + pants + boots all of the **same element as the power in your hand** = Resistance I (`FULL_SET_RESISTANCE_LEVEL`) while held, added every half second with the holder effects (lasts 2 s, no particles). Comes on top of the cape bonus. Nothing else about the powers changes.

## Eyes (added 2026-12-20, work in game)

"A way to make your avatar's eyes change colour with the element." Bedrock can't recolour a player's skin, so the **hood** draws two glowing eye pixels on top of the face:

- **Geometry** `geometry.elem_eyes` (`packs/RP/models/entity/elem_eyes.geo.json`, generated): bones `body` > `head` > `elem_eyes`; two zero-depth 2x1 px planes at the usual skin eye row (face row 4 from the top = model y 27-28; face columns 1-2 and 5-6 = x -3..-1 and 1..3) at z -4.55, just in front of the face (-4) and the skin's hat layer (-4.5). Only 4 pixels: the face stays visible. Zero-depth cubes: vanilla uses them too (armadillo `[2, 5, 0]`).
- **Colour from the power in the main hand:** every cape attachable has `scripts.pre_animation` `variable.elem_eye = query.is_item_name_any('slot.weapon.mainhand', 'elem:fire_power', 'elem:fire_sword') ? 1.0 : (... ice 2, wind 3, poison 4, lightning 5, water 6, earth 7, nature 8, light 9, shadow 10, lava 11, crystal 12, void 13, soul 14 ...) : 0.0`, fourteen textures `eyes_<element>` (`textures/models/armor/elem_eyes_<element>.png`, 8x4) and a second geometry `eyes`, material `eyes` = `armor`. `controller.render.elem_eyes` (`packs/RP/render_controllers/elem_eyes.render_controllers.json`) picks `Array.eyes[math.max(variable.elem_eye - 1.0, 0.0)]` and hides everything with `part_visibility` `variable.elem_eye > 0.0` when no power is held. So any hood shows the colour of whatever power you hold (Fire Hood + Ice Power = ice-blue eyes). Queries and variables only, no `c.`.
- **Glow:** `"ignore_lighting": true` in the render controller, as vanilla uses for glowing layers (breeze eyes, creaking eyes, warden glow, charged creeper). The vanilla eye materials (`breeze_eyes`, `creaking_eyes`, spider) are engine materials, not in the samples, so we use our `armor` material; if `ignore_lighting` isn't honoured on an attachable the eyes are still bright colours.
- **Evidence:** vanilla `attachables/shield.entity.json` sets variables in `pre_animation` from `query.is_item_name_any('slot.weapon.mainhand', ...)` of the wearer; vanilla `bow` attachable uses a second geometry + texture array picked by Molang (`array.bow_texture_frames[query.get_animation_frame]`); `breeze.entity.json` draws its eyes with a second geometry and render controller (`controller.render.breeze_eyes`, `ignore_lighting`). Not yet seen together on a worn attachable.
- **Turn the eyes off:** in `packs/RP/render_controllers/elem_eyes.render_controllers.json` change `"*": "variable.elem_eye > 0.0"` to `"*": false` (one file), or remove `"controller.render.elem_eyes"` from the fourteen cape attachables. Colours: `eyes` in each `art/elements/<id>.mjs` (outer / inner: fire orange `#ff7a1a`, ice light blue, wind pale cyan, poison green, lightning yellow, water blue, earth amber `#d9861c` / `#ffd27a`, nature bright green `#3fe01c` / `#c8ff8a`, light gold `#ffd84a` / white, shadow violet `#8a2be2` / lilac `#d7a8ff`, lava red-orange `#ff3d00` / `#ffb36b`, crystal pink `#ff6ad5` / `#ffd6f5`, void teal `#00e5d4` / `#b8fff7`, soul pale cyan `#7fe8ff` / `#e6fdff`). No eyes without the hood (they're part of it).

## Command: `/elem:suit` (added 2026-12-20, works in game)

`/elem:suit <fire|ice|wind|poison|lightning|water|earth|nature|light|shadow|lava|crystal|void|soul> [player]` (the choices are `Object.keys(ELEMENTS)`, so they follow `src/elements/index.ts`) puts the element's cape, chestplate, pants and boots on the player (default: whoever typed it) and hands them its power. Cheats required, permission level GameDirectors (operators). Old armour goes to the inventory (dropped if full); if the main hand holds something else, the power goes to the inventory instead. If the element has a weapon (`Element.weapon`, e.g. the Fire Sword), it goes into the inventory too (dropped at the feet if full), every time, with a chat line saying where it went (added 2026-12-21; an "already has one" check wrongly reported a sword the player didn't have, so it was removed). Stable API: `system.beforeEvents.startup` -> `customCommandRegistry.registerEnum("elem:element", ...)` + `registerCommand(...)`; the callback runs read-only, so the equipping happens in `system.run`. Code: `equipSuit` in `src/main.ts`. Without the add-on's command, the vanilla way still works: `/replaceitem entity @s slot.armor.head 0 elem:fire_cape` (and `slot.armor.chest/legs/feet`, `slot.weapon.mainhand`).

## World settings: `/elem:settings` (added 2026-12-21, works in game)

The user asked for optional features switched in game (not a separate pack). Operators (permission GameDirectors; cheats **not** required, so it works in survival worlds) type:

- `/elem:settings`: list every setting, ON/OFF, with what it does.
- `/elem:settings <setting>`: show one.
- `/elem:settings <setting> true|false`: switch it for this world. Saved in the world (world dynamic property `elem:setting.<name>`; deleted again when set back to the default), so each world keeps its own choices.

| Setting | Default (constant in `src/core/settings.ts`) | Does |
|---|---|---|
| `flying` | on (`FLYING`) | Hold jump in the air to fly |
| `trail` | on (`FIRE_TRAIL`) | Trail behind you while moving |
| `handeffects` | on (`HAND_FLAMES`) | Particles at your hands |
| `capebonus` | on (`CAPE_MATCH_BONUS`) | Matching cape: faster flying, thicker trail |
| `setbonus` | on (`FULL_SET_BONUS`) | Matching full suit: Resistance |
| `fireresistance` | on (`HOLDER_FIRE_RESISTANCE`) | Holding Fire or Lava Power: no burning (Lava's `holderEffect` `fire_resistance` is given only while this is on, `main.ts` holder loop) |
| `pvp` | off (`PVP`) | Powers hurt other players |
| `sparepets` | on (`SPARE_PETS`) | Powers never hurt tamed pets |
| `breakblocks` | off (`BREAK_BLOCKS`) | Fireballs break blocks |
| `blockeffects` | off (`BLOCK_EFFECTS`) | Powers change blocks: fire lights fires and melts snow and ice, ice freezes water into frosted ice, poison leaves slime puddles, wind blows plants and snow away, lightning makes glass, water puts out fires and cools lava, earth raises stone pillars and packs sand, nature grows plants and crops, light leaves glowing light spots, the black hole tears up plants and snow, lava leaves magma pools and melts snow and ice, crystal grows amethyst on stone and cages mobs, void blinks leave linked warp pads, soul makes soul sand and soul fire (see Block effects below; help text ends "..., amethyst, warp pads, soul sand and soul fire..."). Replaced the old `burnblocks` (2026-12-21) |
| `reallightning` | off (`REAL_LIGHTNING`) | Lightning special also spawns a real bolt (fires, hurts pets) |

Code: `SETTING_DEFAULTS`, `SETTING_HELP`, `on(name)`, `setSetting` in `src/core/settings.ts` (with the default constants); every switchable check calls `on("<name>")`. New setting: add it to both tables and use `on()`. A world where the old `burnblocks` was switched keeps an unused `elem:setting.burnblocks` property; it does nothing. The glowing eyes are drawn by the resource pack and can't be switched here.

## Block effects (world setting `blockeffects`, added 2026-12-21, works in game)

Off by default, so kids' worlds stay as they are until a grown-up types `/elem:settings blockeffects true`. Where: the **end of the stream** where it hits a block (every `STREAM_HIT_EVERY_TICKS` = 10 ticks, blocks within `STREAM_BLOCK_RADIUS` 1.5 of a point 0.3 in front of the hit face, nearest first) and the **special's impact** (random blocks within the radius below). Only air or the exact blocks listed are ever replaced, and each hit changes at most a few blocks. "On the ground" = an air block above a block you can stand on (not air, liquid, fire, snow layer, plants or a puddle, and a downward `getBlockFromRay` with `includePassableBlocks: false` stops on it).

| Element | Stream end | Special |
|---|---|---|
| Fire | Plants it touches catch fire every hit: up to 2 (`FIRE_STREAM_PLANTS_MAX`) within 1.5 (`FIRE_PLANT_RADIUS`): grass, flowers (tall ones too), bushes, saplings, leaves, vines turn into fire (`burnPlant`). Plus a 35% chance (`FIRE_STREAM_FIRE_CHANCE`) to light one `minecraft:fire` on bare ground; melts up to 2 (`FIRE_STREAM_MELT_MAX`) | Fireball: first fire in front of the hit face if there is ground there (the old `burnblocks` behaviour), then up to 6 in total (`FIREBALL_FIRES`) at random ground spots or plants (plants burn first when picked) within 3 (`FIREBALL_FIRE_RADIUS`); melts up to 16 (`FIREBALL_MELT_MAX`). With `breakblocks` the explosion also `causesFire` |
| (melting) | `snow_layer` -> air, `ice` / `frosted_ice` -> `water` | |
| Ice | Up to 2 blocks (`ICE_STREAM_BLOCKS_MAX`): surface water source (`water`, `liquid_depth` 0, air above) -> `frosted_ice` (melts back by itself like Frost Walker ice), `fire` / `soul_fire` -> air. No snow since the ice rework (2026-12-21) | Icicle shatter: same within 3.5 (`ICE_BALL_BLOCK_RADIUS`), up to 30 (`ICE_BALL_BLOCKS_MAX`) |
| Poison | 50% chance (`POISON_STREAM_PUDDLE_CHANCE`) to leave one slime puddle on the ground | Poison ball: up to 8 puddles (`POISON_BALL_PUDDLES`) within 2.5 (`POISON_BALL_PUDDLE_RADIUS`) |
| Wind | Up to 2 (`WIND_STREAM_BLOCKS_MAX`): loose plants are broken with `setblock x y z air destroy` (drop like broken by hand), `snow_layer`, fire and slime puddles -> air | Tornado: every 10 ticks (`WIND_TORNADO_BLOCKS_EVERY_TICKS`) up to 4 (`WIND_TORNADO_BLOCKS_PER_STEP`) within 1.75 (`WIND_TORNADO_BLOCK_RADIUS`) of its foot as it moves, at most 40 per tornado (`WIND_TORNADO_BLOCKS_MAX`); same blocks (`windBlock`). Dropped plants are then sucked up and tossed |
| Lightning | Up to 1 (`LIGHTNING_STREAM_BLOCKS_MAX`): `sand` -> `glass`, `red_sand` -> `orange_stained_glass`, copper one stage cleaner | Strike: same within 2 (`LIGHTNING_BLOCK_RADIUS`), up to 12 (`LIGHTNING_BLOCKS_MAX`), plus up to 2 fires (`LIGHTNING_FIRES`) on the ground within 1.5 of the strike |
| Water | Up to 3 (`WATER_STREAM_BLOCKS_MAX`): fire / soul fire -> air, lava source (`lava`, `liquid_depth` 0) -> `obsidian`, flowing lava (`lava` with depth > 0, `flowing_lava`) -> `cobblestone`, `farmland` -> `moisturized_amount` 7 | Water ball: same within 3.5 (`WATER_BALL_BLOCK_RADIUS`), up to 30 (`WATER_BALL_BLOCKS_MAX`) |
| Earth | Up to 1 (`EARTH_STREAM_BLOCKS_MAX`): `sand` -> `sandstone`, `red_sand` -> `red_sandstone`, `mud` -> `packed_mud` (`PACKED`) | Pillars: at each pillar's ground spot (`groundSpot`: the column searched 2 up to 4 down from the aim point) a real `elem:earth_pillar` column rises 2-3 blocks (`EARTH_PILLAR_MIN_HEIGHT` / `_MAX_HEIGHT`), first block 3 ticks after the cast (`EARTH_PILLAR_RISE_DELAY_TICKS`, the mob is already flying), one level every 2 ticks (`EARTH_PILLAR_LEVEL_TICKS`). Only into air (the foot also into a short plant, `EARTH_PILLAR_OVER_PLANTS` true), stops at anything else or where a mob, player or item stands (`occupied`). Crumbles after about 6 s (`EARTH_PILLAR_SECONDS`, +-15%, top first). Without ground: particles and the throw only |
| Nature | Up to 2 (`NATURE_STREAM_BLOCKS_MAX`), like a little bone meal: crops (`wheat`, `carrots`, `potatoes`, `beetroot`) grow 1 stage (`NATURE_STREAM_CROP_STAGES`, state `growth` 0-7), `dirt` with air above -> `grass_block` (30%, `NATURE_DIRT_TO_GRASS_CHANCE`), air on `grass_block` -> `short_grass` or a flower (35% chance `NATURE_STREAM_PLANT_CHANCE`, 35% of them flowers `NATURE_STREAM_FLOWER_SHARE`: dandelion, poppy, cornflower, oxeye daisy, azure bluet, allium, red and pink tulip); vanilla `minecraft:crop_growth_emitter` sparkle | Seed ball: same within 3.5 (`NATURE_BALL_BLOCK_RADIUS`), up to 16 (`NATURE_BALL_BLOCKS_MAX`), plant chance 60% (`NATURE_BALL_PLANT_CHANCE`), 65% flowers (`NATURE_BALL_FLOWER_SHARE`), crops +2 stages (`NATURE_BALL_CROP_STAGES`) |
| Light | 50% chance per hit (`LIGHT_STREAM_SPOT_CHANCE`): one `elem:light_spot` in an air block near the beam's end (in mid-air too); hitting a spot again restarts its timer | Flash: up to 6 (`LIGHT_FLASH_SPOTS`) light spots on the ground within 4 of you (`LIGHT_FLASH_SPOT_RADIUS`) |
| Shadow | Nothing (no `streamBlocks`) | Black hole: every second up to 6 (`SHADOW_HOLE_BLOCKS_PER_SECOND`) blocks within 4 (`SHADOW_HOLE_BLOCK_RADIUS`) of where the orb landed, nearest first, at most 30 per hole (`SHADOW_HOLE_BLOCKS_MAX`): loose plants torn out with `setblock x y z air destroy` (they drop), `snow_layer` -> air (`shadowBlock`). Nothing else |
| Lava | Melts up to 2 (`LAVA_STREAM_MELT_MAX`: `snow_layer` / `powder_snow` -> air, `ice` / `frosted_ice` -> `water`; packed and blue ice stay), plus a 40% chance (`LAVA_STREAM_POOL_CHANCE`) of one `elem:magma_pool` on the ground. Never real lava (it would flow and spread fire) | Eruption: melts up to 16 within 3 (`LAVA_ERUPTION_MELT_MAX`, `_MELT_RADIUS`), then a pool on the eruption's ground spot and more on random ground spots within 2.5, 6 in all (`LAVA_ERUPTION_POOLS`, `_POOL_RADIUS`). Hitting a pool again restarts its timer |
| Crystal | 30% chance per hit (`CRYSTAL_GROW_CHANCE`): one amethyst crystal grows in the air spot in front of the hit face, on the nearest **stone-like** neighbour (`STONE_LIKE`: stone, cobblestone, deepslate, tuff, calcite, basalt, blackstone, sandstone, netherrack, end stone, obsidian, amethyst...), pointing away from it (`minecraft:block_face`); small / medium / large bud or a full cluster, weights 4 / 3 / 2 / 1 (`CRYSTAL_GROW_WEIGHTS`). These are **vanilla blocks and stay** (a cluster drops shards when mined) | Crystal ball: a **cage** of `elem:crystal_cage` blocks around each rooted mob (`buildCages`, `cageSpots`): the sides of its footprint (no corners) for each level its body fills (up to 3) plus a lid (`CRYSTAL_CAGE_TOP`), only into air and never where an entity is (`occupied`); at most 16 per mob (`CRYSTAL_CAGE_BLOCKS_PER_MOB`) and 40 per cast (`CRYSTAL_CAGE_BLOCKS_MAX`); mobs wider than 2 blocks (`CRYSTAL_CAGE_MAX_MOB_WIDTH`: ghasts, the dragon) get none. Grows from the ground up (`CRYSTAL_CAGE_GROW_DELAY_TICKS` 2, then a ring every `CRYSTAL_CAGE_LEVEL_TICKS` 2) and melts after about 6 s (`CRYSTAL_CAGE_SECONDS`, +-15%, top first), when the root wears off |
| Void | Nothing (no `streamBlocks`) | Blink (not swap): a linked pair of `elem:warp_pad` blocks, one where you left and one where you arrived (`placePads`), only if both spots are ground (air or a short plant on ground, via `groundUnder`) or already a pad; otherwise no pads. Pads last 20 s (`VOID_PAD_SECONDS`), both together; at most 3 pairs per player (`VOID_PAD_PAIRS_PER_PLAYER`, the oldest pair fades early). See the warp pad block below |
| Soul | Up to 2 (`SOUL_STREAM_BLOCKS_MAX`): `sand` -> `soul_sand` (stays, a vanilla block), and air on top of `soul_sand` / `soul_soil` -> `soul_fire` (only into air). Vanilla soul fire doesn't spread; it may keep burning on soul blocks until put out (ice and water put out `soul_fire`) | Nothing (the wolves change no blocks) |

"On the ground" = a spot that is air **or a short plant** (`REPLACEABLE_PLANTS`: grass, ferns, small flowers, pink petals, leaf litter...; not two-block-tall plants) above a block you can stand on. Fire burns the plant away, slime covers it. Earth pillars, light spots, magma pools, crystal cages and warp pads count as **not ground** (`NOT_GROUND` in `src/core/blocks.ts`, with `EARTH_PILLAR`, `LIGHT_SPOT`, `MAGMA_POOL`, `CRYSTAL_CAGE` and `WARP_PAD` since 2026-12-21; the last three are exported and imported by `lava.ts` / `crystal.ts` / `void.ts`), so nothing (fire, slime, another light spot) is put on top of a temporary block and left floating when it goes. Fixed 2026-12-21: with air-only spots, fire never lit on grassy ground (every spot held grass or petals), while ice on water worked.

- **Loose plants** (`LOOSE_PLANTS`): `short_grass`, `tall_grass`, `fern`, `large_fern`, `deadbush` (Bedrock id, not `dead_bush`), `short_dry_grass`, `tall_dry_grass`, `bush`, `leaf_litter`, small flowers (`dandelion`, `poppy`, `blue_orchid`, `allium`, `azure_bluet`, the four tulips, `oxeye_daisy`, `cornflower`, `lily_of_the_valley`, `torchflower`, `pink_petals`, `wildflowers`, `open_eyeblossom`, `closed_eyeblossom`). Not tall flowers, not the wither rose.
- **Copper** (`COPPER_SCRAPE`): `oxidized_` -> `weathered_` -> `exposed_` -> clean, for `copper` (clean = `copper_block`), `cut_copper` and `chiseled_copper`. Full blocks only (no stairs, slabs, grates, bulbs, which have states).
- Every id was checked in `vendor/bedrock-samples/metadata/vanilladata_modules/mojang-blocks.json` (samples 1.26.70.3), states and values too (`liquid_depth` 0-15, `moisturized_amount` 0-7).
- Fire lit by script behaves like any fire: it **can spread** to wood, wool and leaves (game rule `doFireTick`), and burns out on stone. The setting's help text says so.
- Code: shared in `src/core/blocks.ts`: `blocksNear` (sphere scan, nearest first or shuffled), `changeBlocks` (stops at the cap), `groundUnder`, `lightFire` (fire, lightning), `putOutFire` (ice, water), `blockEffects`; per element in `src/elements/<id>.ts`: `melt`, `burnPlant`, `fireBlocks` (fire), `iceBlock`, `windBlock`, `lightningBlock`, `waterBlock`, `placePuddle` and the puddle block component (poison), `earthBlock`, `raisePillar`, `crumble` and the pillar block component (earth), `natureBlock` (nature), `placeSpot`, `spotTick` and the light spot block component (light), `shadowBlock` (shadow, called from `holeTick`), `melt`, `placePool`, `poolTick`, `coolPool` and the magma pool block component (lava), `growCrystal`, `buildCages`, `shatter` and the crystal cage block component (crystal), `placePads`, `padTick`, `fadePad` and the warp pad block component (void), `soulBlock` (soul); each element's `streamBlocks` and a `blockEffects(label, fn)` call in each special. All inside `safe(...)` and `on("blockeffects")`.

### Slime puddle block `elem:slime_puddle`

- `packs/BP/blocks/slime_puddle.json` (format 1.26.60, like Cooper City): `menu_category` `none` (not in the creative inventory, still usable in `/setblock` for testing), geometry `geometry.elem_slime_puddle` (one 16x1x16 px cube, only the top face drawn; `packs/RP/models/blocks/slime_puddle.geo.json`), material `elem_slime_puddle` with `render_method` `blend` (see-through green; `packs/RP/textures/terrain_texture.json` -> `textures/blocks/slime_puddle.png`), `collision_box: false` (walk through it; streams and rays pass it), thin `selection_box` (16x1x16), breaks instantly (`seconds_to_destroy` 0, explosion resistance 0), `minecraft:loot` = `loot_tables/blocks/slime_puddle.json` (empty: no drops), `minecraft:replaceable` (place a block into it), `liquid_detection` water `broken` (water washes it away), `movable` `popped`, light dampening 0, `minecraft:tick` every 10 ticks, custom component `elem:slime_puddle`. Sound `slime` (`packs/RP/blocks.json`), name "Slime Puddle" (`tile.elem:slime_puddle.name`).
- **Script** (`blockComponentRegistry.registerCustomComponent("elem:slime_puddle", ...)`): `onTick` (every half second) gives mobs standing in it (`canHurt`, so not players unless `pvp`, not pets with `sparepets`) Poison I 3 s and Slowness I 2 s (`SLIME_PUDDLE_*`); removes the puddle if the block under it is gone.
- **Drying up:** when placed, the script calls `block.scheduleNamedTick("elem:dry", ~SLIME_PUDDLE_SECONDS x 20 ticks, +-15%)` (stable in 2.12.0); `onNamedTick` sets it to air. Backup: a puddle with no named tick scheduled (placed by `/setblock`, or the tick got lost) gets one in its next `onTick`. Hitting a puddle with poison again restarts its timer.

### Stone pillar block `elem:earth_pillar` (added 2026-12-21, works in game)

- `packs/BP/blocks/earth_pillar.json` (format 1.26.60): `menu_category` `none`, vanilla `minecraft:geometry.full_block`, texture `elem_earth_pillar` (`textures/blocks/earth_pillar.png`: earthy brown rock with strata, cracks and pebbles, drawn by `art/elements/earth.mjs` `extras()`, so it reads as temporary), `render_method` `opaque`, normal full collision (you can stand on it), `seconds_to_destroy` 0.5, explosion resistance 1, empty loot (`loot_tables/blocks/earth_pillar.json`), `movable` `popped`, light dampening 15, map colour `#8a6a48`, `minecraft:tick` every 20 ticks, custom component `elem:earth_pillar`. Sound `stone` (`packs/RP/blocks.json`), name "Stone Pillar" (`tile.elem:earth_pillar.name`).
- **Script** (`src/elements/earth.ts`, registered in `onStartup`): each block gets `scheduleNamedTick("elem:crumble", ~EARTH_PILLAR_SECONDS x 20, +-15%, + 4 ticks per level below the top)`, so a pillar crumbles from the top; `onNamedTick` sets air with `elem:earth_crumble` dust and `dig.gravel`. Backup: `onTick` schedules a crumble when none is scheduled (`/setblock`, lost tick).
- In game 2026-12-21 the user reported Earth working as a whole ("All three work"). Not reported one by one: pillars stopping next to mobs, the top-first crumbling, the `onTick` backup.

### Light spot block `elem:light_spot` (added 2026-12-21, works in game)

An **invisible block that gives light**, for Light Power's glow left behind.
- `packs/BP/blocks/light_spot.json` (format 1.26.60): `menu_category` `none`, geometry `geometry.elem_light_spot` (`packs/RP/models/blocks/light_spot.geo.json`, generated by `art/elements/light.mjs`: one 1x1x1 px cube in the middle with only its `up` face), texture `elem_light_spot` (`textures/blocks/light_spot.png`, **fully transparent**), `render_method` `alpha_test` (drops transparent pixels, so nothing is drawn), `ambient_occlusion` 0, `face_dimming` false, `collision_box: false` and `selection_box: false` (walk and click through it; it can't be targeted or broken by hand), `light_emission` 13, `light_dampening` 0, breaks instantly, explosion resistance 0, empty loot (`loot_tables/blocks/light_spot.json`), `minecraft:replaceable` (place a block into it), water breaks it (`liquid_detection` `broken`), `movable` `popped`, `minecraft:tick` every 20 ticks, custom component `elem:light_spot`. Sound `glass`, name "Light Spot" (`tile.elem:light_spot.name`).
- **Script** (`src/elements/light.ts`): placed by `placeSpot` only into air (flash: only on ground via `groundUnder`); `scheduleNamedTick("elem:fade", ~LIGHT_SPOT_SECONDS x 20, +-15%)`, `onNamedTick` sets air. `onTick` (every second) shows a faint `elem:light_spot_mote` so you can see where it is, and schedules a fade if none is scheduled.
- In game 2026-12-21 the user reported Light working as a whole ("All three work"). Not reported one by one: that the block itself is fully invisible from every angle (only the mote shows), how far light level 13 reaches, fading after a reload.

### Magma pool block `elem:magma_pool` (added 2026-12-21, works in game)

A glowing lava splat that is **not** real lava (it never flows or lights fires), left by Lava Power.
- `packs/BP/blocks/magma_pool.json` (format 1.26.60): `menu_category` `none`, geometry `geometry.elem_magma_pool` (`packs/RP/models/blocks/magma_pool.geo.json`, generated by `art/elements/lava.mjs`: one 16x1x16 px cube, only the top face drawn, like the slime puddle), texture `elem_magma_pool` (`textures/blocks/magma_pool.png`: orange splat with a hot core and dark crust flakes, partly transparent), `render_method` `blend`, `ambient_occlusion` 0, `face_dimming` false, `collision_box: false` (walk through it), thin `selection_box` (16x1x16), breaks instantly, explosion resistance 0, empty loot (`loot_tables/blocks/magma_pool.json`), `minecraft:replaceable`, water breaks it (`liquid_detection` `broken`), `movable` `popped`, `light_emission` 10, light dampening 0, map colour `#ff6a00`, `minecraft:tick` every 10 ticks, custom component `elem:magma_pool`. Sound `stone` (`packs/RP/blocks.json`), name "Magma Pool" (`tile.elem:magma_pool.name`).
- **Script** (`src/elements/lava.ts`, registered in `onStartup`): placed by `placePool` only on ground (`groundUnder`); `scheduleNamedTick("elem:cool", ~MAGMA_POOL_SECONDS x 20, +-15%)`, `onNamedTick` -> `coolPool`: air, grey `elem:lava_cool` puffs and `random.fizz`. `onTick` (every half second, `poolTick`): mobs standing in it (`canHurt` with no source: not players unless `pvp`, not pets with `sparepets`) take `MAGMA_POOL_DAMAGE` lava damage and burn `MAGMA_POOL_BURN_SECONDS`; now and then a vanilla `minecraft:lava_particle` spark (`MAGMA_POOL_SPARK_CHANCE`) and a quiet `liquid.lavapop` (`MAGMA_POOL_POP_CHANCE`); removes the pool if the block under it is gone; schedules cooling if none is scheduled.
- In game 2026-12-21 the user reported Lava working as a whole ("All three work"). Not reported one by one: burning mobs standing in a pool, cooling after a reload.

### Crystal cage block `elem:crystal_cage` (added 2026-12-21, works in game)

See-through pink crystal that walls a rooted mob in, left by Crystal Power's ball.
- `packs/BP/blocks/crystal_cage.json` (format 1.26.60): `menu_category` `none`, vanilla `minecraft:geometry.full_block`, texture `elem_crystal_cage` (`textures/blocks/crystal_cage.png`, drawn by `art/elements/crystal.mjs`: a darker frame, facet streaks and white glints, partly transparent), `render_method` `blend`, `ambient_occlusion` 0, `face_dimming` false, **normal full collision** (that's the cage), breaks instantly, explosion resistance 0, empty loot (`loot_tables/blocks/crystal_cage.json`), `movable` `popped`, `light_emission` 5, light dampening 0, map colour `#e07ad0`, `minecraft:tick` every 20 ticks, custom component `elem:crystal_cage`. Not replaceable, no liquid detection. Sound `amethyst_block`, name "Crystal Cage" (`tile.elem:crystal_cage.name`).
- **Script** (`src/elements/crystal.ts`): `buildCages` places it ring by ring with `system.runTimeout`, re-checking each spot (`isAir`, `occupied`); `scheduleNamedTick("elem:shatter", ~CRYSTAL_CAGE_SECONDS x 20, +-15%, 3 ticks earlier per level)`, `onNamedTick` -> `shatter`: air, `elem:crystal_shatter` and `break.amethyst_cluster`. `onTick` (every second) schedules a shatter if none is scheduled.
- In game 2026-12-21 the user reported Crystal working as a whole ("All three work"). Not reported one by one: how the see-through cage looks from inside and outside, cages next to walls, melting top first.

### Warp pad block `elem:warp_pad` (added 2026-12-21, works in game)

A thin glowing teal swirl on the ground, left in linked pairs by Void blinks: step on one, come out at the other.
- `packs/BP/blocks/warp_pad.json` (format 1.26.60): `menu_category` `none`, geometry `geometry.elem_warp_pad` (`packs/RP/models/blocks/warp_pad.geo.json`, generated by `art/elements/void.mjs`: one 16x1x16 px cube, only the top face drawn, like the slime puddle), texture `elem_warp_pad` (`textures/blocks/warp_pad.png`: teal ring, two spiral arms, bright core, stars, partly transparent), `render_method` `blend`, `ambient_occlusion` 0, `face_dimming` false, `collision_box: false` (walk into it), thin `selection_box` (16x1x16), breaks instantly, explosion resistance 0, empty loot (`loot_tables/blocks/warp_pad.json`), `minecraft:replaceable`, water breaks it, `movable` `popped`, `light_emission` 7, light dampening 0, map colour `#00b8a9`, `minecraft:tick` every **4** ticks, custom component `elem:warp_pad`. Sound `glass`, name "Warp Pad" (`tile.elem:warp_pad.name`).
- **Linking** (`src/elements/void.ts`): the link lives only in the script: a `Map` `links` (both ways) keyed `"<dimension id>|x,y,z"` (`blockKey`), plus the pairs per player (`pairsByOwner`). **Not saved:** after `/reload` or reopening the world, old pads are unlinked: they just sit there and fade. Breaking one pad by hand: its partner unlinks the next time someone steps on it (nothing happens) and fades on its timer.
- **Travel** (`padTick`, every 4 ticks): players and **tamed pets** whose feet are in the pad block (not riding and not ridden; never other mobs) are teleported to the partner's `bottomCenter()` with `warpFx` swirls (`elem:void_warp`, `mob.endermen.portal`). Arrivals must **step off** first (`restingOn`) and are ignored for 1.5 s (`VOID_PAD_ARRIVAL_COOLDOWN_SECONDS`), so no ping-pong; the blinker also starts "resting" on the arrival pad. A player's trip also starts the 6 s no-fall-damage window. Linked pads send up `elem:warp_pad_mote` sparkles (35% per tick, `VOID_PAD_MOTE_CHANCE`).
- **Fading:** `scheduleNamedTick("elem:warp_fade", VOID_PAD_SECONDS x 20)` (no randomness, both pads together); `onNamedTick` -> `fadePad`: air, `elem:void_fizzle`, `block.end_portal_frame.fill`. Also fades when the block under it is gone; `onTick` schedules a fade if none is scheduled (`/setblock`, lost tick). A new blink onto an old pad relinks it and restarts its timer.
- In game 2026-12-21 the user reported Void working as a whole ("Works"). Not reported one by one: how the pad looks, pets travelling, unlinking after a reload.

## Controls

| Action | PC | iPad |
|---|---|---|
| Stream (flames, ice shards, gust, toxic cloud, electric arc, water jet, pebble blast, leaves, light beam, shadow smoke, lava blobs, shard spray, rift beam, soul fire) | Hold right mouse button | Long-press the screen (hold) |
| Special (fireball, icicle, wind ball (tornado), poison ball, lightning strike, water ball, stone pillars, seed ball, radiant flash, black hole orb, eruption, crystal ball, blink / swap, spirit wolves) | Sneak (Shift) + right-click | Sneak button on + tap |
| Stop the stream | Let go, or switch hotbar slot | Lift your finger, or switch slot |
| Fly up | Jump, then keep holding Space | Jump, then keep holding the jump button |
| Fly where you look | Hold Space + W | Hold jump + push the joystick forward |
| Land | Let go of jump: you drift down gently | Same |

Backup: if holding doesn't start a stream on some device, every tap gives a short burst (`STREAM_TAP_SECONDS`).

## How it works

- **Stream:** the item has `minecraft:use_modifiers` with `use_duration` 3600 s, so it can be "used" (held) for an hour and nothing is consumed. `world.afterEvents.itemStartUse` starts a stream for that player; `itemStopUse` / `itemReleaseUse` / `itemCompleteUse` end it. A `system.runInterval` every tick, per streaming player: finds the hand position (head + 0.7 forward, 0.3 right, 0.35 down), clips the range with `dimension.getBlockFromRay` (walls and water stop it), spawns `elem:flame_stream` with a `MolangVariableMap` (`setSpeedAndDirection("variable.stream", ...)`: the particle reads direction and speed from it), smoke near the end every 3 ticks, a crackle every 8 ticks, and every 10 ticks hits mobs inside the cone: `applyDamage` (cause `fire`, damaging entity = player) + `setOnFire`. Stops when the item is no longer in the main hand.
- **Overheat:** heat counts ticks of flames; at `STREAM_MAX_SECONDS` the stream pauses for `STREAM_COOLDOWN_SECONDS` (fizz sound), then resumes by itself if still held. Heat bar on the action bar. Heat cools at 2x speed when not streaming.
- **Fireball:** the custom component `elem:power` (`onUse`) fires when sneaking; `itemStartUse` while sneaking too (a script cooldown swallows the double trigger). Script spawns `elem:fireball` at the hand, sets `projectile.owner = player` and calls `EntityProjectileComponent.shoot(dir * FIREBALL_SPEED)`. On hit (`projectileHitEntity` / `projectileHitBlock`): `elem:fire_burst` + vanilla `minecraft:large_explosion` particles, explode sound, `FIREBALL_DAMAGE` + burn to every mob within `FIREBALL_RADIUS` (not the thrower). Direct hit adds 2 from the entity JSON. No block damage unless `BREAK_BLOCKS`. Backups: a fireball that vanished or stopped moving blasts where it last was; one that flies `FIREBALL_MAX_SECONDS` fizzles; strays from before a `/reload` are removed every 5 s.
- **Other elements** (2026-12-20): same stream, overheat, flying, trail and hand code as fire; only the element file (`src/elements/<id>.ts`) differs. `special` is either a **projectile special** (`projectile`, `projectileTrail`, `launchSound`, optional `speed` / `cooldownSeconds`, `impact()`; fire, ice, wind, poison, water, nature, shadow, crystal) or an **instant special** (`cast(player, origin, dir)`, optional `cooldownSeconds`; lightning, earth, light, lava, void, soul). New balls (`elem:ice_ball`, `wind_ball`, `poison_ball`, `water_ball`, `nature_ball`, `shadow_orb`, `crystal_ball`) have **no** `impact_damage` in JSON: all their damage is scripted through `canHurt`. Shared helpers: `hurt(target, source, damage, cause)`, `effect(target, id, seconds, level)`, `push(target, along, strength, lift)` (`applyKnockback`), `douse` (`extinguishFire`), `areaEffect(dimension, at, radius, source, hit, friendly?)` (hit = mobs canHurt allows; friendly = harmless touch for everyone else, used to put out fires), `ringBurst`. Optional element fields: `streamRange` (lightning 5, earth 6, lava 5, crystal 8), `streamFriendly` (ice, water: put out burning players/pets in the stream; nature: Regeneration; light: heals), `holderEffect` (fire and lava: `fire_resistance`, given only while the world setting `fireresistance` is on; water: `water_breathing`), `holderTick` (poison: `removeEffect("poison")`; nature: the holder Regeneration; light: Night Vision; shadow: invisible while flying, `flyInvisible`; void: notes the tick it saw you holding it, a backup for the fall-damage check), `handCoreParticle` (water, light, lava, crystal, void, soul), `handSpin` (water, crystal, void: `variable.spin` from `HAND_BALL_SPIN`; crystal's core pulses with it), `onStartup` (poison, earth, light, lava, crystal, void: their block components; void also subscribes the fall-damage cancel; soul only subscribes `playerLeave` to send a leaving player's wolves away).
- **Black hole** (Shadow, `src/elements/shadow.ts`): `openHole` on impact keeps one `Hole` per owner in a `Map` (a new orb collapses the owner's old hole) and starts a `system.runInterval(..., 1)` per hole; `holeTick(hole, age)` draws `elem:shadow_core` + `elem:shadow_ring` every 2 ticks and `elem:shadow_wisp` every 3, hums (`portal.portal`, `beacon.ambient`) every `SHADOW_HUM_EVERY_TICKS`, pulls (`pullMob`: `applyKnockback` toward the middle, strength from `SHADOW_PULL_EDGE` to `SHADOW_PULL_CENTRE`, capped at `SHADOW_PULL_MAX_SHARE` of the distance; `pullLoose`: `clearVelocity` + `applyImpulse` on `minecraft:item` and `minecraft:xp_orb`), core damage and the block effects. At `SHADOW_HOLE_SECONDS` `endHole` clears the interval and `collapse` bursts (`elem:shadow_collapse` ring, `mob.warden.sonic_boom`, `beacon.deactivate`) and throws mobs outward. Opening sounds `mob.warden.sonic_charge`, `mob.endermen.portal`. Pulls only targets `canHurt` allows, so never you, friends or pets.
- **Tornado** (Wind, `src/elements/wind.ts`, 2026-12-21): built like the black hole. `touchDown` on impact: a small pop (`elem:wind_burst` ring with 4 puffs, `minecraft:wind_explosion_emitter`, `wind_charge.burst`), then the ground under the impact point (`groundAt`: column scan from 1 above to 10 below, stepping 0.4 back toward the thrower so a wall hit doesn't search inside the wall; never a downward ray). Over water, lava, nothing or an unloaded chunk it only pops. Heading = flat direction from the thrower to the impact (random without a thrower). One `Tornado` per owner in a `Map` (a new one ends the old, with its fling) and one `system.runInterval(..., 1)` each. `tornadoTick`: `drift` moves the foot `WIND_TORNADO_DRIFT` per tick, wobbling up to `WIND_TORNADO_WOBBLE` rad off the throw heading, re-finding the ground within `WIND_TORNADO_STEP_MAX` up/down each tick; a higher wall or deeper drop: it stays and turns 60-120 degrees; water, lava or an unloaded chunk ends it. Swirl emitter every tick with `variable.tornado_height/_base/_top`, dust every 2 ticks, `mob.breeze.whirl` + `mob.breeze.idle_air` (low pitch) every 20. Every `WIND_TORNADO_PUSH_EVERY_TICKS`: mobs `canHurt` allows within `WIND_TORNADO_PULL_RADIUS` (flat) get one `applyKnockback` = pull in (capped at `WIND_TORNADO_PULL_MAX_SHARE` of the distance) + tangential spin (same turn as the particles), vertical `WIND_TORNADO_LIFT` in the core (`WIND_TORNADO_CORE_RADIUS`) else `WIND_TORNADO_EDGE_LIFT`; core damage `entityAttack` from the thrower every `WIND_TORNADO_DAMAGE_EVERY_TICKS`; above the top (`WIND_TORNADO_HEIGHT`) a mob is flung (`push` outward, `WIND_TORNADO_FLING_PUSH` / `_LIFT`) and left alone `WIND_TORNADO_FLING_REST_TICKS`. Items and xp orbs: `clearVelocity` + `applyImpulse` (pull, spin, lift), tossed out at the top. `endTornado` (time up, the owner left, water/lava/unloaded, or a new throw): clears the interval, a small puff and `wind_charge.burst`, flings every mob and tosses every item still within the radius.
- **Spirit wolves** (Soul, `src/elements/soul.ts`, 2026-12-21): the wolves are **not entities** (no tamed wolves left behind, nothing to kill or save): each is a position kept by the script. `summon` keeps one `Pack` per player in a `Map` (a new cast ends the old pack) and starts one `system.runInterval(..., 1)` per pack; `packTick` ends it when the owner is no longer valid (left the game), changed dimension, or after `SOUL_WOLF_SECONDS`; every `SOUL_WOLF_SCAN_EVERY_TICKS` it lists the mobs `canHurt` allows within `SOUL_WOLF_SEEK_RANGE` of the owner. `wolfTick` per wolf: keeps a valid target (alive, still hurtable, not too far from the owner) or picks the nearest one (`pickTarget`; a mob another wolf already hunts counts `SOUL_WOLF_SHARE_PENALTY` blocks farther, mobs more than `SOUL_WOLF_REACH_UP` above the wolf are skipped); with none it runs round the owner (`SOUL_WOLF_CIRCLE_RADIUS`). It moves up to `SOUL_WOLF_SPEED` along the ground: `groundAt` (column scan from 1 above to `SOUL_WOLF_DROP` below, like the tornado's; never a downward ray; water and lava count as ground, the spirits run on them), a wall higher than a step: it climbs `SOUL_WOLF_CLIMB` per tick, a deeper drop: it glides down `SOUL_WOLF_FALL` per tick, an unloaded chunk: it fades. Stuck for `SOUL_WOLF_STUCK_TICKS` (or chasing twice that long): it gives up that mob for good, or with no mob jumps back next to the owner; farther than `SOUL_WOLF_LEASH` from the owner (they flew off): jumps back. **Bite** within `SOUL_WOLF_BITE_RANGE` (flat) and the mob's feet at most `SOUL_WOLF_BITE_HEIGHT` above the wolf: `magic` damage from the owner, `push` away, `elem:soul_bite`, `mob.wolf.bark` (pitch 0.6), `heal` the owner `SOUL_WOLF_DRAIN`, then `SOUL_WOLF_BITE_REST_TICKS` before the next mob. Drawn every tick (see `packs/RP/particles/AGENTS.md`, Spirit wolves). Summon: `elem:soul_puff` at each wolf, `mob.wolf.whine` (pitch 0.5, there is no vanilla howl sound) and `particle.soul_escape`. Fade: `elem:soul_puff` + `particle.soul_escape`.
- **Soul drain** (`heal` in `soul.ts`): `minecraft:health` `setCurrentValue(min(effectiveMax, current + amount))`, only while hurt and alive, with `elem:soul_drain` sparkles; the stream's drain is counted per player per second (`drained`) and capped at `SOUL_STREAM_DRAIN_MAX_PER_SECOND`.
- **Shadow invisibility while flying** (`flyInvisible`, `SHADOW_FLY_INVISIBLE`): a holder in the air holding jump (same rule as flying, needs `flying` on) gets Invisibility for `SHADOW_INVISIBLE_TICKS` (15 ticks), topped up while in the air; on landing (ground, water, creative flight, gliding) our short Invisibility is removed at once; a longer one (a potion) is left alone. Worn armour and the cape still show (vanilla invisibility hides only the body).
- **Eruption** (Lava): `eruptionPoint` (like `strikePoint`: block or mob on the line of sight, else the ground below the far end, up to `LAVA_ERUPTION_RANGE`), `groundSpot` (column 2 up to 4 down), then `lava_ash` + `mob.magmacube.big` / `bucket.empty_lava` and after `LAVA_ERUPTION_DELAY_TICKS` the burst (`elem:lava_eruption`, `lava_ash`, vanilla `minecraft:lava_particle`, `elem:lava_burst` ring, `random.explode`, `liquid.lava`) and the area hit.
- **Blink and swap** (Void, `src/elements/void.ts`, `cast`): `swapTarget` casts `getBlockFromRay` (no liquids, no passable blocks) and `getEntitiesFromRay` (`NOT_TARGETS`) from the head, up to `VOID_SWAP_RANGE`; the nearest mob before the wall that `canHurt` allows (not the dragon or the wither) is swapped: mob teleported to your feet, you to its feet (`teleport` with `rotation: getRotation()`, so nobody's view turns). Else `blinkSpot`: ray along the view up to `VOID_BLINK_RANGE` (liquids count as walls), stop `VOID_BLINK_WALL_GAP` before the hit, then step back toward you every 0.5 (`VOID_BLINK_SEARCH_STEP`) until a **safe spot**: feet block and the one above passable (`bodyFits`: air, a loose plant, a slime puddle / light spot / magma pool / warp pad; never liquids; inside the world's height range), trying feet one below the point first, then at it. No floor needed for the player (you may land in mid-air, hence no fall damage). None before `VOID_BLINK_MIN_DISTANCE` = `elem:void_fizzle` and `random.fizz`. Effects: `elem:void_warp` and `mob.endermen.portal` at both ends, `mob.shulker.teleport` on arrival.
- **Rift beam blink** (mobs): `randomSpotNear` tries 12 random spots (`VOID_MOB_BLINK_TRIES`) 1.5 to 4 blocks sideways, from 2 up to 2 down; a spot needs `bodyFits` **and a solid floor** (`solidFloor`: not air, liquid, a thin layer, or anything with lava, magma, fire, cactus, campfire, sweet berry, powder snow, pointed dripstone or water in its id). No spot = the mob stays.
- **No fall damage** (Void, `VOID_NO_FALL_DAMAGE`): `world.beforeEvents.entityHurt` (stable in 2.12.0) subscribed in `onStartup` with `{ allowedDamageCauses: [EntityDamageCause.fall], entityFilter: { type: "minecraft:player" } }`; sets `event.cancel = true` when the player holds Void Power in the main hand (`equippable` read inside the before-event; if that throws, "held within the last 15 ticks" from `holderTick`) or blinked, swapped or used a pad within `VOID_SAFE_FALL_SECONDS`. Players only; swapped mobs and pets can still take fall damage.
- **Lightning strike:** `strikePoint`: `getBlockFromRay` and `getEntitiesFromRay` from the head along the view, up to `LIGHTNING_STRIKE_RANGE`; nearest block or mob (not the caster) wins; looking at the sky strikes the ground below the far end. Visual: `elem:lightning_segment` every 0.5 block from `LIGHTNING_BOLT_HEIGHT` down, zig-zagging, plus `elem:lightning_burst` ring and `elem:lightning_flash`; sounds `ambient.weather.lightning.impact` and `ambient.weather.thunder` (volume 0.6). Only with `REAL_LIGHTNING` also `spawnEntity("minecraft:lightning_bolt")`.
- **Damage causes:** fire `fire`; ice `freezing` (blazes and striders are `freezing_vulnerable`, snow golems immune); poison, light, shadow, void and soul `magic` (witches resist it); nature `thorns`; lava `lava` (`EntityDamageCause.lava`, then `setOnFire`; fire-immune mobs such as blazes, magma cubes and striders, and anyone with Fire Resistance, ignore it); wind, lightning, water, earth and crystal `entityAttack`. Light's undead bonus: `target.matches({ families: ["undead"] })` (vanilla type family of zombies, husks, drowned, skeletons, strays, bogged, phantoms, the wither, wither skeletons, zoglins, zombified piglins...), plus `setOnFire` (fire-immune undead don't burn). Not `lightning`: vanilla axolotls and turtles take 2000x lightning damage. Not `drowning`.
- **Flying** (added 2026-12-20, `moveTick`): every tick, a player holding a power who is in the air (`!isOnGround`, not in water, not creative-flying or gliding) and holding jump (`isJumping`) is pushed with `applyKnockback` (works on players; replaces their velocity). Forward input (`inputInfo.getMovementVector().y > 0.1`) = fly along the view direction at `FLY_SPEED`, else rise at `FLY_LIFT`. A downward jet of the element's stream particle at the feet (flames, frost, gust, toxic cloud, sparks, water, pebbles, leaves, light, shadow smoke, lava, shards, rift beam, soul flames; plus the element's `flyParticle` around the body: `fly_ice`, `fly_bubbles`, `fly_sparks`, `fly_dust`, `fly_leaves`, `fly_light`, `fly_shadow`, `fly_embers`, `fly_crystal`, `fly_void`, `fly_soul`) and its `flySound`. Shadow also turns you invisible while flying (see Shadow invisibility). Until they land they get `slow_falling` every 10 ticks (no fall damage), even if they switch item. Uses jump, not sneak, because on touch screens sneak only reports 1 tick.
- **Trail:** every 2 ticks a holder who moved at least `FIRE_TRAIL_MIN_MOVE` blocks since last tick (position delta; player velocity is unreliable on the server) leaves the element's `trailParticle` at their feet (`elem:fire_trail`, `frost_trail`, `wind_trail`, `poison_trail`, `spark_trail`, `water_trail`, `earth_trail`, `nature_trail`, `light_trail`, `shadow_trail`, `lava_trail`, `crystal_trail`, `void_trail`, `soul_trail`). Particles only: no blocks change, no damage.
- **Landing splash** (added 2026-12-21, `moveTick`, `landingSplash`): while a player thrusts (flying), `flewWith` remembers the element and `flyPeakY` the highest point. On landing on the ground (`isOnGround`, not in water) after a fall of at least `LANDING_SPLASH_MIN_HEIGHT` blocks, `elem:land_<id>` spawns 0.05 above the feet (an expanding ring in the element's look; crystal adds `elem:land_crystal_shards`) with `variable.land_size` from `LANDING_SPLASH_SMALL` to `LANDING_SPLASH_BIG` (full at `LANDING_SPLASH_FULL_HEIGHT` blocks), plus a sound from `LANDING_SOUNDS` (fire `mob.blaze.shoot`, ice `random.glass`, wind `wind_charge.burst`, poison `mob.slime.big`, lightning `firework.twinkle`, water `random.splash`, earth `mace.smash_ground`, nature `break.cherry_leaves`, light `random.orb`, shadow `charge.sculk`, lava `mob.magmacube.big`, crystal `break.amethyst_cluster`, void `mob.shulker.teleport`, soul `dig.soul_sand`) at `LANDING_SOUND_VOLUME`. The element is the one you flew with, even if you switched item. Landing in water: no splash. Needs the `flying` setting. A normal jump while holding jump counts as flying, so it gives a small splash. Looks only: no damage, push or blocks. Confirmed in game 2026-12-21.
- **Safety:** never hurts, pushes or gives effects to the user, other players (`PVP` off), tamed pets (`SPARE_PETS`), items, armor stands, projectiles. Only harmless touches reach friends: putting out fire (water, ice), Regeneration (nature) and healing (light; the flash also gives the caster Regeneration). The black hole and the wind tornado pull, hurt and throw only mobs `canHurt` allows (dropped items and xp orbs are pulled, never destroyed); magma pools burn what `canHurt(target, undefined)` allows (not players unless `pvp`, and then with no source the caster too; not pets with `sparepets`), like slime puddles; crystal cages are built only around mobs the ball may hurt and never inside anyone. Soul's spirit wolves chase and bite only mobs `canHurt` allows, and only heal their owner (never anyone else). Void blinks and swaps only mobs `canHurt` allows (never the ender dragon or the wither), lands only where a body fits (never in blocks, liquids or below / above the world), and cancels only the holder's own fall damage; warp pads carry only players and tamed pets. No element changes blocks unless the world setting `blockeffects` is on (see Block effects); Lava never places real lava.

## Tunables

Where they live (since the 2026-12-21 split; names and values unchanged): stream, fireball speed/cooldown/lifetime, hand, flying, trail, cape and full-set numbers at the top of `src/main.ts`; each element's own numbers (fire: `STREAM_DAMAGE`, `STREAM_BURN_SECONDS`, `FIREBALL_*`, `FIRE_*`; `ICE_*`, `WIND_*`, `POISON_*` and `SLIME_PUDDLE_*`, `LIGHTNING_*`, `WATER_*`, `HOLDER_POISON_IMMUNE`, `HOLDER_WATER_BREATHING`; since 2026-12-21 also `EARTH_*`, `NATURE_*` and `HOLDER_NATURE_REGEN`, `LIGHT_*` and `HOLDER_NIGHT_VISION*`, `SHADOW_*`, `LAVA_*` and `MAGMA_POOL_*`, `CRYSTAL_*`, `VOID_*`, `SOUL_*`) at the top of `src/elements/<id>.ts`; the world-setting defaults (`FLYING`, `FIRE_TRAIL`, `HAND_FLAMES`, `CAPE_MATCH_BONUS`, `FULL_SET_BONUS`, `HOLDER_FIRE_RESISTANCE`, `PVP`, `SPARE_PETS`, `BREAK_BLOCKS`, `BLOCK_EFFECTS`, `REAL_LIGHTNING`) in `src/core/settings.ts`; `BALL_COOLDOWN_SECONDS` and `STREAM_BLOCK_RADIUS` (used by several elements) in `src/core/helpers.ts`.

| Constant | Default | Does |
|---|---|---|
| `STREAM_RANGE` | 7 | Reach in blocks |
| `STREAM_START_RADIUS`, `STREAM_SPREAD` | 0.6, 0.2 | Cone width at the hand, extra width per block |
| `STREAM_DAMAGE`, `STREAM_HIT_EVERY_TICKS` | 2, 10 | Damage per hit, how often (mobs ignore hits faster than ~10 ticks anyway) |
| `STREAM_BURN_SECONDS` | 4 | Burn time after the flames touch |
| `STREAM_MAX_SECONDS`, `STREAM_COOLDOWN_SECONDS` | 6, 2 | Overheat after 6 s, cool 2 s (0 = never overheat) |
| `SHOW_HEAT_BAR` | true | Heat bar / "recharging" on the action bar |
| `STREAM_TAP_SECONDS` | 1.5 | Backup burst per tap |
| `FIREBALL_COOLDOWN_SECONDS` | 1.5 | Between fireballs |
| `FIREBALL_SPEED` | 1.6 | Blocks per tick |
| `FIREBALL_DAMAGE`, `FIREBALL_RADIUS`, `FIREBALL_BURN_SECONDS` | 6, 5, 5 | The blast (radius doubled from 2.5 on 2026-12-20) |
| `FIREBALL_BLAST_PUFFS` | 8 | Extra explosion puffs in a ring, so the blast looks as big as its radius |
| `HAND_FLAMES` | true | Small flames flicker from your hands while you hold a power (added 2026-12-20) |
| `HAND_FLAME_EVERY_TICKS` | 2 | How often a new puff of hand flames appears (lower = more) |
| `HAND_FLAMES_BOTH_HANDS` | true | false = only the hand holding the power |
| `HAND_BALL_SPIN` | 0.25 | Water ball spin (radians per tick); keep `particle_age * 5` in `hand_water.json` equal to it x 20 |
| `FLYING` | true | Hold jump in the air to fly |
| `FLY_SPEED` | 0.7 | Blocks per tick when flying forward (14 a second) |
| `FLY_LIFT`, `FLY_FORWARD_LIFT` | 0.45, 0.1 | Rise speed with jump alone; extra lift flying forward |
| `FLY_MAX_UP`, `FLY_MAX_DOWN` | 0.7, 0.7 | Fastest climb and dive |
| `FLY_SAFE_LANDING` | true | Slow falling after flying, until you land |
| `FIRE_TRAIL` | true | Flames left behind while moving with a power |
| `FIRE_TRAIL_EVERY_TICKS`, `FIRE_TRAIL_MIN_MOVE` | 2, 0.08 | Trail thickness; how fast you must move |
| `LANDING_SPLASH` | true | Splash in the element's look when you land after flying |
| `LANDING_SPLASH_MIN_HEIGHT`, `LANDING_SPLASH_FULL_HEIGHT` | 1.5, 12 | No splash below this fall; full size from this fall |
| `LANDING_SPLASH_SMALL`, `LANDING_SPLASH_BIG` | 0.6, 1.5 | Splash size (`variable.land_size`) for small and full falls |
| `LANDING_SOUND_VOLUME` | 0.7 | Landing sound volume |
| `FIREBALL_MAX_SECONDS` | 5 | Fizzles out after this |
| `BREAK_BLOCKS` | **false** | true = real explosion (`createExplosion`, breaks blocks) |
| `PVP` | false | Hurt other players |
| `SPARE_PETS` | true | Never hurt tamed animals |
| `HOLDER_FIRE_RESISTANCE` | true | Fire Resistance while holding Fire Power |
| `BALL_COOLDOWN_SECONDS` | 1.5 | Between ice, wind, poison, water, seed and crystal balls (all fizzle after `FIREBALL_MAX_SECONDS`) |
| `ICE_STREAM_DAMAGE`, `ICE_STREAM_SLOW_SECONDS`, `ICE_STREAM_SLOW_LEVEL` | 1, 3, 3 | Ice shard stream per hit |
| `ICE_BALL_SPEED`, `ICE_BALL_DAMAGE`, `ICE_BALL_RADIUS` | 1.5, 4, 4 | Icicle (entity still `elem:ice_ball`) |
| `ICE_BALL_SLOW_SECONDS`, `ICE_BALL_SLOW_LEVEL`, `ICE_BALL_WEAKNESS_SECONDS` | 6, 4, 6 | Icicle effects |
| `ICE_SHELL_EVERY_TICKS` | 10 | Icicle: `elem:ice_shell` on each hit mob this often while it is slowed |
| `ICE_SHATTER_VOLUME`, `ICE_SHATTER_PITCH` | 1, 1.2 | Icicle shatter sounds (`block.ice.break`, `random.glass`) |
| `WIND_STREAM_PUSH`, `WIND_STREAM_LIFT`, `WIND_STREAM_DAMAGE` | 1.2, 0.25, 0 | Gust per hit |
| `WIND_BALL_SPEED` | 1.8 | Wind ball (it carries the tornado) |
| `WIND_TORNADO_SECONDS`, `WIND_TORNADO_HEIGHT` | 6, 4 | How long a tornado lasts; how tall it is (mobs above it are flung) |
| `WIND_TORNADO_BASE_RADIUS`, `WIND_TORNADO_TOP_RADIUS` | 0.4, 2 | Funnel width at the ground and at the top (swirl particles) |
| `WIND_TORNADO_DRIFT`, `WIND_TORNADO_WOBBLE`, `WIND_TORNADO_STEP_MAX` | 0.08, 0.6, 2 | Blocks per tick along the throw direction; most wobble off it (radians); most step up/down it follows |
| `WIND_TORNADO_PULL_RADIUS`, `WIND_TORNADO_PUSH_EVERY_TICKS` | 4, 3 | Mobs and items within this (flat) are caught; how often they are pushed |
| `WIND_TORNADO_PULL`, `WIND_TORNADO_PULL_MAX_SHARE`, `WIND_TORNADO_SPIN` | 0.25, 0.3, 0.35 | Pull in (capped at this share of the distance), spin round (knockback strengths) |
| `WIND_TORNADO_LIFT`, `WIND_TORNADO_EDGE_LIFT` | 0.32, 0.08 | Lift in the core / outside it |
| `WIND_TORNADO_CORE_RADIUS`, `WIND_TORNADO_DAMAGE`, `WIND_TORNADO_DAMAGE_EVERY_TICKS` | 1.5, 1, 10 | Core damage |
| `WIND_TORNADO_FLING_PUSH`, `WIND_TORNADO_FLING_LIFT`, `WIND_TORNADO_FLING_REST_TICKS` | 2, 0.8, 20 | Fling at the top and at the end; flung mobs/items left alone this long |
| `WIND_TORNADO_ITEM_PULL`, `WIND_TORNADO_ITEM_SPIN`, `WIND_TORNADO_ITEM_LIFT`, `WIND_TORNADO_ITEM_TOSS` | 0.12, 0.2, 0.22, 0.5 | Impulses on dropped items and xp orbs |
| `WIND_TORNADO_DUST_EVERY_TICKS`, `WIND_TORNADO_HOWL_EVERY_TICKS`, `WIND_TOUCHDOWN_RADIUS` | 2, 20, 2 | Dust particles, howl sound; size of the touchdown / end puff ring |
| `POISON_STREAM_DAMAGE`, `POISON_STREAM_SECONDS`, `POISON_STREAM_LEVEL` | 1, 4, 1 | Toxic cloud per hit |
| `POISON_BALL_SPEED`, `POISON_BALL_DAMAGE`, `POISON_BALL_RADIUS` | 1.3, 3, 4.5 | Poison ball |
| `POISON_BALL_SECONDS`, `POISON_BALL_LEVEL`, `POISON_BALL_NAUSEA_SECONDS` | 8, 2, 8 | Poison ball effects |
| `HOLDER_POISON_IMMUNE` | true | Holding Poison Power removes Poison from you |
| `LIGHTNING_STREAM_RANGE`, `LIGHTNING_STREAM_DAMAGE` | 5, 3 | Electric arc |
| `LIGHTNING_STRIKE_RANGE`, `LIGHTNING_STRIKE_DAMAGE`, `LIGHTNING_STRIKE_RADIUS` | 40, 8, 3 | Lightning strike |
| `LIGHTNING_COOLDOWN_SECONDS`, `LIGHTNING_BOLT_HEIGHT` | 2.5, 16 | Between strikes; how tall the bolt looks |
| `REAL_LIGHTNING` | **false** | true = also a real `minecraft:lightning_bolt` (lights fires, hurts players and pets, transforms mobs) |
| `WATER_STREAM_DAMAGE`, `WATER_STREAM_PUSH` | 1, 0.5 | Water jet per hit |
| `WATER_FIRE_MOB_BONUS` | 4 | Extra water damage to blazes and magma cubes |
| `WATER_BALL_SPEED`, `WATER_BALL_DAMAGE`, `WATER_BALL_RADIUS`, `WATER_BALL_PUSH`, `WATER_BALL_LIFT` | 1.5, 3, 4, 1.2, 0.4 | Water ball |
| `HOLDER_WATER_BREATHING` | true | Water Breathing while holding Water Power |
| `CAPE_MATCH_BONUS` | true | Wearing the cape of the power you hold gives the bonus below (false = capes are only looks) |
| `CAPE_FLY_SPEED_BONUS` | 1.15 | Forward flying speed x this with the matching cape |
| `CAPE_TRAIL_EVERY_TICKS` | 1 | Trail every this many ticks with the matching cape (instead of `FIRE_TRAIL_EVERY_TICKS` 2) |
| `FULL_SET_BONUS` | true | Cape + chestplate + pants + boots of the held power's element give Resistance while held (false = armour is only protection and looks) |
| `FULL_SET_RESISTANCE_LEVEL` | 1 | Resistance level of the full set bonus |
| `BLOCK_EFFECTS` | **false** | Default of the world setting `blockeffects`: powers change blocks |
| `STREAM_BLOCK_RADIUS` | 1.5 | Blocks this close to the stream's end can change |
| `FIRE_STREAM_FIRE_CHANCE`, `FIRE_STREAM_MELT_MAX` | 0.35, 2 | Fire stream: chance of one fire per hit; snow/ice melted per hit |
| `FIREBALL_FIRE_RADIUS`, `FIREBALL_FIRES`, `FIREBALL_MELT_MAX` | 3, 6, 16 | Fireball fires and melting |
| `ICE_STREAM_BLOCKS_MAX` | 2 | Ice stream: blocks per hit |
| `ICE_BALL_BLOCK_RADIUS`, `ICE_BALL_BLOCKS_MAX` | 3.5, 30 | Icicle shatter: radius, most blocks (water -> frosted ice, fires out) |
| `WIND_STREAM_BLOCKS_MAX` | 2 | Wind: blown away per stream hit |
| `WIND_TORNADO_BLOCK_RADIUS`, `WIND_TORNADO_BLOCKS_EVERY_TICKS`, `WIND_TORNADO_BLOCKS_PER_STEP`, `WIND_TORNADO_BLOCKS_MAX` | 1.75, 10, 4, 40 | Tornado: blown away along its path |
| `POISON_STREAM_PUDDLE_CHANCE`, `POISON_BALL_PUDDLE_RADIUS`, `POISON_BALL_PUDDLES` | 0.5, 2.5, 8 | Slime puddles from the stream and the ball |
| `SLIME_PUDDLE_SECONDS` | 20 | A puddle dries up after about this long (+-15%) |
| `SLIME_PUDDLE_POISON_SECONDS`, `SLIME_PUDDLE_POISON_LEVEL`, `SLIME_PUDDLE_SLOW_SECONDS`, `SLIME_PUDDLE_SLOW_LEVEL` | 3, 1, 2, 1 | What a puddle does to mobs in it (every half second) |
| `LIGHTNING_STREAM_BLOCKS_MAX` | 1 | Electric arc: blocks per hit |
| `LIGHTNING_BLOCK_RADIUS`, `LIGHTNING_BLOCKS_MAX`, `LIGHTNING_FIRES` | 2, 12, 2 | Lightning strike: glass/copper radius and cap, small fires |
| `WATER_STREAM_BLOCKS_MAX`, `WATER_BALL_BLOCK_RADIUS`, `WATER_BALL_BLOCKS_MAX` | 3, 3.5, 30 | Water: per hit / per ball |

Earth, Nature and Light (added 2026-12-21; all at the top of `src/elements/earth.ts`, `nature.ts`, `light.ts`):

| Constant | Default | Does |
|---|---|---|
| `EARTH_STREAM_RANGE`, `EARTH_STREAM_DAMAGE` | 6, 2 | Pebble blast reach and damage per hit |
| `EARTH_STREAM_PUSH`, `EARTH_STREAM_LIFT` | 0.6, 0.15 | Pebble blast push back |
| `EARTH_PILLAR_RANGE` | 16 | Pillars burst where you look, up to this far |
| `EARTH_PILLARS`, `EARTH_PILLAR_SPACING` | 3, 2 | Number of pillars (1-3: middle, then each side); blocks between them |
| `EARTH_PILLAR_RADIUS`, `EARTH_PILLAR_DAMAGE` | 1.6, 4 | Mobs this close to a pillar are hurt and thrown (once per cast) |
| `EARTH_PILLAR_LIFT`, `EARTH_PILLAR_PUSH` | 1.0, 0.3 | How high and how far they are thrown |
| `EARTH_COOLDOWN_SECONDS` | 2.5 | Between pillar casts |
| `EARTH_PILLAR_MIN_HEIGHT`, `EARTH_PILLAR_MAX_HEIGHT` | 2, 3 | Pillar block height (block effects) |
| `EARTH_PILLAR_SECONDS` | 6 | Pillars crumble after about this long (+-15%, top first) |
| `EARTH_PILLAR_RISE_DELAY_TICKS`, `EARTH_PILLAR_LEVEL_TICKS` | 3, 2 | Ticks before the first block rises; between levels |
| `EARTH_PILLAR_OVER_PLANTS` | true | A pillar foot may replace a short plant (false = only air; plants block it) |
| `EARTH_STREAM_BLOCKS_MAX` | 1 | Pebble blast: blocks packed per hit (sand, red sand, mud) |
| `NATURE_STREAM_DAMAGE`, `NATURE_STREAM_SLOW_SECONDS`, `NATURE_STREAM_SLOW_LEVEL` | 1, 3, 2 | Leaf stream per hit (thorns damage, Slowness) |
| `NATURE_STREAM_PULL`, `NATURE_STREAM_PULL_LIFT`, `NATURE_PULL_MIN_DISTANCE` | 0.35, 0.05, 2.5 | Pull toward you per hit; not closer than this |
| `NATURE_FRIEND_HEAL`, `NATURE_FRIEND_REGEN_SECONDS`, `NATURE_FRIEND_REGEN_LEVEL` | true, 3, 2 | Friends in the stream or the seed ball blast get Regeneration (only if they have none) |
| `NATURE_BALL_SPEED`, `NATURE_BALL_DAMAGE`, `NATURE_BALL_RADIUS` | 1.4, 3, 4 | Seed ball (cooldown `BALL_COOLDOWN_SECONDS`) |
| `NATURE_BALL_ROOT_SECONDS`, `NATURE_BALL_ROOT_LEVEL` | 4, 7 | Seed ball roots mobs: Slowness VII |
| `HOLDER_NATURE_REGEN`, `NATURE_HOLDER_REGEN_EVERY_SECONDS`, `NATURE_HOLDER_REGEN_SECONDS` | true, 10, 5 | Holding Nature Power while hurt: Regeneration I for 5 s every 10 s |
| `NATURE_STREAM_BLOCKS_MAX`, `NATURE_STREAM_PLANT_CHANCE`, `NATURE_STREAM_FLOWER_SHARE` | 2, 0.35, 0.35 | Stream: blocks per hit, chance a grass spot gets a plant, share of flowers |
| `NATURE_DIRT_TO_GRASS_CHANCE`, `NATURE_STREAM_CROP_STAGES` | 0.3, 1 | Stream: dirt -> grass chance; crop stages per hit |
| `NATURE_BALL_BLOCK_RADIUS`, `NATURE_BALL_BLOCKS_MAX` | 3.5, 16 | Seed ball: block radius, most blocks |
| `NATURE_BALL_PLANT_CHANCE`, `NATURE_BALL_FLOWER_SHARE`, `NATURE_BALL_CROP_STAGES` | 0.6, 0.65, 2 | Seed ball: plants, flowers, crop stages |
| `LIGHT_STREAM_DAMAGE`, `LIGHT_UNDEAD_BONUS`, `LIGHT_UNDEAD_BURN_SECONDS` | 1, 3, 2 | Light beam per hit; extra to undead, which burn briefly |
| `LIGHT_FRIEND_HEAL` | 1 | Health a friend in the beam gets back per hit (half a heart) |
| `LIGHT_FLASH_RADIUS`, `LIGHT_FLASH_DAMAGE`, `LIGHT_FLASH_UNDEAD_BONUS`, `LIGHT_FLASH_UNDEAD_BURN_SECONDS` | 6, 2, 6, 4 | Radiant flash |
| `LIGHT_FLASH_BLIND_SECONDS`, `LIGHT_FLASH_WEAK_SECONDS`, `LIGHT_FLASH_WEAK_LEVEL` | 5, 5, 1 | Flash effects on mobs |
| `LIGHT_FLASH_REGEN_SECONDS`, `LIGHT_FLASH_REGEN_LEVEL`, `LIGHT_FLASH_FRIEND_REGEN_SECONDS` | 4, 2, 3 | Flash heals: you Regeneration II, friends Regeneration I |
| `LIGHT_COOLDOWN_SECONDS` | 4 | Between flashes |
| `HOLDER_NIGHT_VISION`, `HOLDER_NIGHT_VISION_SECONDS` | true, 15 | Night Vision while holding Light Power, topped up every half second (kept above 10 s so it doesn't blink) |
| `LIGHT_STREAM_SPOT_CHANCE` | 0.5 | Beam: chance per hit of a light spot (block effects) |
| `LIGHT_FLASH_SPOT_RADIUS`, `LIGHT_FLASH_SPOTS` | 4, 6 | Flash: light spots on the ground around you |
| `LIGHT_SPOT_SECONDS` | 20 | Light spots fade after about this long (+-15%) |

Shadow, Lava and Crystal (added 2026-12-21; all at the top of `src/elements/shadow.ts`, `lava.ts`, `crystal.ts`):

| Constant | Default | Does |
|---|---|---|
| `SHADOW_STREAM_DAMAGE`, `SHADOW_STREAM_BLIND_SECONDS` | 1, 4 | Shadow smoke per hit (magic damage, Blindness) |
| `SHADOW_ORB_SPEED`, `SHADOW_COOLDOWN_SECONDS` | 1.3, 6 | Black hole orb; between orbs (longer than a hole lasts) |
| `SHADOW_HOLE_SECONDS`, `SHADOW_HOLE_HEIGHT` | 5, 1 | How long a hole stays open; how far above the impact its middle floats |
| `SHADOW_PULL_RADIUS`, `SHADOW_PULL_EVERY_TICKS` | 8, 2 | Mobs this close are pulled, every this many ticks |
| `SHADOW_PULL_EDGE`, `SHADOW_PULL_CENTRE`, `SHADOW_PULL_MAX_SHARE` | 0.15, 0.5, 0.3 | Pull strength at the edge and near the middle (blocks per tick); never more than this share of the distance left |
| `SHADOW_PULL_MAX_LIFT` | 0.12 | Most up/down speed while pulled |
| `SHADOW_ITEM_PULL` | 0.25 | Impulse on dropped items and xp orbs |
| `SHADOW_CORE_RADIUS`, `SHADOW_CORE_DAMAGE`, `SHADOW_CORE_DAMAGE_EVERY_TICKS` | 1.5, 2, 10 | Damage in the core |
| `SHADOW_COLLAPSE_RADIUS`, `SHADOW_COLLAPSE_DAMAGE`, `SHADOW_COLLAPSE_PUSH`, `SHADOW_COLLAPSE_LIFT` | 6, 3, 2, 0.7 | The collapse at the end |
| `SHADOW_HUM_EVERY_TICKS` | 30 | Deep hum repeat |
| `SHADOW_FLY_INVISIBLE`, `SHADOW_INVISIBLE_TICKS` | true, 15 | Invisible while flying with Shadow Power; Invisibility length, topped up in the air |
| `SHADOW_HOLE_BLOCK_RADIUS`, `SHADOW_HOLE_BLOCKS_PER_SECOND`, `SHADOW_HOLE_BLOCKS_MAX` | 4, 6, 30 | Black hole block effects: plants and snow torn up |
| `LAVA_STREAM_RANGE`, `LAVA_STREAM_DAMAGE`, `LAVA_STREAM_BURN_SECONDS` | 5, 3, 2 | Lava blobs per hit |
| `LAVA_ERUPTION_RANGE`, `LAVA_ERUPTION_RADIUS` | 16, 3.5 | Eruption: how far you can aim, blast radius |
| `LAVA_ERUPTION_DAMAGE`, `LAVA_ERUPTION_BURN_SECONDS` | 6, 4 | Eruption damage and burn |
| `LAVA_ERUPTION_LIFT`, `LAVA_ERUPTION_PUSH` | 0.7, 0.4 | Mobs thrown up and away |
| `LAVA_ERUPTION_DELAY_TICKS`, `LAVA_COOLDOWN_SECONDS` | 5, 3 | Rumble before the burst; between eruptions |
| `LAVA_STREAM_POOL_CHANCE`, `LAVA_STREAM_MELT_MAX` | 0.4, 2 | Stream: chance of a magma pool per hit; snow/ice melted per hit |
| `LAVA_ERUPTION_POOLS`, `LAVA_ERUPTION_POOL_RADIUS` | 6, 2.5 | Eruption: magma pools around the spot |
| `LAVA_ERUPTION_MELT_RADIUS`, `LAVA_ERUPTION_MELT_MAX` | 3, 16 | Eruption: snow/ice melted |
| `MAGMA_POOL_SECONDS` | 10 | Pools cool after about this long (+-15%) |
| `MAGMA_POOL_DAMAGE`, `MAGMA_POOL_BURN_SECONDS` | 1, 3 | What a pool does every half second to mobs in it |
| `MAGMA_POOL_SPARK_CHANCE`, `MAGMA_POOL_POP_CHANCE` | 0.25, 0.08 | Chance per half second of a lava spark / a pop sound |
| `CRYSTAL_STREAM_RANGE`, `CRYSTAL_STREAM_DAMAGE` | 8, 2 | Shard spray reach and damage per hit |
| `CRYSTAL_HIT_CHIME_VOLUME`, `CRYSTAL_HIT_CHIME_PITCH` | 0.6, 1.3 | Chime on each mob hit |
| `CRYSTAL_BALL_SPEED`, `CRYSTAL_BALL_DAMAGE`, `CRYSTAL_BALL_RADIUS` | 1.6, 4, 3.5 | Crystal ball (cooldown `BALL_COOLDOWN_SECONDS`) |
| `CRYSTAL_ROOT_SECONDS`, `CRYSTAL_ROOT_LEVEL` | 4, 7 | Ball roots mobs: Slowness VII |
| `CRYSTAL_RING_EVERY_TICKS` | 20 | Shard ring around a caged mob, renewed while rooted |
| `CRYSTAL_CAGE_TOP` | true | Cage gets a lid |
| `CRYSTAL_CAGE_BLOCKS_PER_MOB`, `CRYSTAL_CAGE_BLOCKS_MAX`, `CRYSTAL_CAGE_MAX_MOB_WIDTH` | 16, 40, 2 | Cage blocks per mob and per cast; wider mobs get no cage |
| `CRYSTAL_CAGE_SECONDS` | 6 | Cage melts after about this long (+-15%, top first) |
| `CRYSTAL_CAGE_GROW_DELAY_TICKS`, `CRYSTAL_CAGE_LEVEL_TICKS` | 2, 2 | Before the first ring; between rings |
| `CRYSTAL_GROW_CHANCE` | 0.3 | Spray: chance per hit of an amethyst crystal on stone (stays) |
| `CRYSTAL_GROW_WEIGHTS` | 4, 3, 2, 1 | Small, medium, large bud, cluster |

Void (added 2026-12-21; at the top of `src/elements/void.ts`):

| Constant | Default | Does |
|---|---|---|
| `VOID_STREAM_DAMAGE` | 1 | Rift beam magic damage per hit |
| `VOID_STREAM_BLINK_CHANCE` | 0.25 | Chance per hit that the mob blinks away |
| `VOID_MOB_BLINK_RADIUS`, `VOID_MOB_BLINK_UP_DOWN`, `VOID_MOB_BLINK_TRIES` | 4, 2, 12 | Where a blinked mob may land (sideways, up/down); random spots tried |
| `VOID_SWAP_RANGE` | 16 | Swap with a mob you look at this close |
| `VOID_BLINK_RANGE` | 16 | Otherwise blink up to this far where you look |
| `VOID_BLINK_WALL_GAP`, `VOID_BLINK_SEARCH_STEP` | 0.5, 0.5 | Stop this far before walls; step back this much while looking for a safe spot |
| `VOID_BLINK_MIN_DISTANCE` | 1.5 | Closer than this: fizzle |
| `VOID_COOLDOWN_SECONDS` | 2 | Between blinks / swaps |
| `VOID_NO_FALL_DAMAGE`, `VOID_SAFE_FALL_SECONDS` | true, 6 | No fall damage while holding Void Power, and this long after a blink, swap or pad trip |
| `VOID_PAD_SECONDS` | 20 | Warp pads fade after this (both of a pair together; block effects) |
| `VOID_PAD_ARRIVAL_COOLDOWN_SECONDS` | 1.5 | Pads ignore someone who just arrived this long (they must also step off) |
| `VOID_PAD_PAIRS_PER_PLAYER` | 3 | Most pad pairs per player; the oldest goes early |
| `VOID_PAD_MOTE_CHANCE` | 0.35 | Chance per pad tick (4 ticks) of a sparkle on a linked pad |

Soul (added 2026-12-21; at the top of `src/elements/soul.ts`):

| Constant | Default | Does |
|---|---|---|
| `SOUL_STREAM_DAMAGE` | 1 | Soul fire magic damage per hit |
| `SOUL_STREAM_DRAIN`, `SOUL_STREAM_DRAIN_MAX_PER_SECOND` | 0.5, 1 | Health back per stream hit; most per second from the stream |
| `SOUL_COOLDOWN_SECONDS` | 2 | Between packs (a new pack sends the old one away) |
| `SOUL_WOLVES` | 3 | Wolves per pack |
| `SOUL_WOLF_SECONDS`, `SOUL_WOLF_BITES` | 8, 3 | A wolf fades after this long or this many bites |
| `SOUL_WOLF_SEEK_RANGE` | 16 | Mobs this close to you are hunted |
| `SOUL_WOLF_SPEED` | 0.45 | Blocks per tick |
| `SOUL_WOLF_BITE_RANGE`, `SOUL_WOLF_BITE_HEIGHT` | 1.3, 2.5 | Bite reach (flat); highest a mob's feet may be above the wolf |
| `SOUL_WOLF_DAMAGE`, `SOUL_WOLF_PUSH`, `SOUL_WOLF_LIFT` | 3, 0.4, 0.2 | Bite damage (magic) and knockback |
| `SOUL_WOLF_DRAIN` | 1 | Health back to you per bite |
| `SOUL_WOLF_BITE_REST_TICKS` | 10 | Pause after a bite |
| `SOUL_WOLF_SHARE_PENALTY`, `SOUL_WOLF_REACH_UP` | 8, 3 | Spread over different mobs; skip mobs flying higher than this above the wolf |
| `SOUL_WOLF_CIRCLE_RADIUS`, `SOUL_WOLF_CIRCLE_SPEED` | 2.5, 0.1 | With no mob: circle you (radians per tick) |
| `SOUL_WOLF_DROP`, `SOUL_WOLF_FALL`, `SOUL_WOLF_CLIMB` | 3, 0.5, 0.35 | Drops it runs down; glide speed down deeper ones; climb speed up walls |
| `SOUL_WOLF_STUCK_TICKS`, `SOUL_WOLF_LEASH` | 40, 24 | Stuck this long: give up the mob or come back; farther than this from you: jump back |
| `SOUL_WOLF_SCAN_EVERY_TICKS`, `SOUL_WOLF_TRAIL_EVERY_TICKS`, `SOUL_WOLF_APPEAR_TICKS` | 5, 2, 6 | Mob list refresh; ghost trail; a new wolf grows in this many ticks |
| `SOUL_STREAM_BLOCKS_MAX` | 2 | Stream: soul sand / soul fire per hit (block effects) |

Levels are effect levels (1 = amplifier 0). Damage is in half-hearts.

JSON tunables: Fire Sword attack damage `minecraft:damage` 6 and enchantability `minecraft:enchantable` value 14 (`packs/BP/items/fire_sword.json`); slime puddle effect interval `minecraft:tick` 10 ticks (`packs/BP/blocks/slime_puddle.json`); earth pillar and light spot backup tick 20 ticks, light spot brightness `light_emission` 13 (`packs/BP/blocks/earth_pillar.json`, `light_spot.json`); magma pool tick 10 ticks and glow `light_emission` 10, crystal cage backup tick 20 ticks and glow 5 (`magma_pool.json`, `crystal_cage.json`); warp pad tick 4 ticks (how fast pads react; also the mote rate) and glow `light_emission` 7 (`warp_pad.json`); walking speed while streaming `movement_modifier` 0.7 (`packs/BP/items/*_power.json`); fireball direct-hit damage 2, fireball look size `scale` 0.75 (`packs/BP/entities/fireball.json`, `packs/RP/entity/fireball.entity.json`); ball gravity in `packs/BP/entities/*_ball.json` and `shadow_orb.json` (ice 0.01, wind 0, poison, water, nature, shadow orb and crystal 0.02), ball look size `scale` in `packs/RP/entity/` (shadow orb 1.2, crystal ball 1.3); all looks in `packs/RP/particles/`.

## Adding an element (layout since 2026-12-21)

Since 2026-12-21 every element has its **own files**, so several helpers can build elements in parallel, each only creating its own files. The main session then makes the small **shared edits** in one go. Use an existing element as the template: `water` (projectile special, simple), `lightning` (instant special, no projectile), `poison` (own block), `earth` (instant special + a temporary solid block), `light` (instant special + an invisible light block), `shadow` (a ball that starts a timed area effect: `system.runInterval` per instance), `lava` (instant special + a thin temporary block that hurts mobs), `crystal` (a ball + a temporary see-through solid block built around mobs), `void` (instant special that teleports, a before-event that cancels damage, linked block pairs kept in a script `Map`), `soul` (instant special that sends out moving particle "companions": the spirit wolves, positions kept by the script and drawn by a parametric particle every tick). Earth, Nature and Light (2026-12-21) were the first elements built this way, by three helpers in parallel; Shadow, Lava and Crystal (2026-12-21) the second batch, the same way; Void (2026-12-21) by one helper; Soul (2026-12-21) by one helper. `void` is a reserved word in TypeScript, so its file exports `voidElement` and `index.ts` registers it as `void: voidElement` (the registry key, not the export name, is the id). The id below is `<id>` (lowercase, e.g. `earth`); the namespace stays `elem:`.

### A. New files for the element (the helper creates only these)

Script and art:
- [ ] `src/elements/<id>.ts`: `export const <id>: Element = {...}` with its tunables (named constants, `<ID>_...`) at the top of the file and any block-effect functions only it uses. Fields: see `src/elements/AGENTS.md` (`label` with a § colour, `streamParticle`, `streamStartSound`, `streamSound`, `streamHit`, `special`, optional `streamExtraParticle`, `streamRange`, `streamFriendly`, `streamBlocks`, `handParticle`, `handCoreParticle`, `handSpin`, `flyParticle`, `trailParticle`, `flySound`, `holderEffect`, `holderTick`, `onStartup`). Import shared code from `../core/*.js` (with the `.js` extension). Only vanilla sound ids from `vendor/bedrock-samples/resource_pack/sounds/sound_definitions.json`.
- [ ] `art/elements/<id>.mjs`: `export default { id, colours, powerIcon, cape, capePattern, capeIcon, emblem, eyes }` (+ optional `extras()` for files only it has). Fields: see `art/elements/AGENTS.md`.

Behavior pack (`packs/BP/`), copy the matching file of another element and replace the id everywhere:
- [ ] `items/<id>_power.json`: identifier `elem:<id>_power`, display name `item.elem:<id>_power`, icon `elem_<id>_power`, `"elem:power": { "element": "<id>" }` (the script finds the element from the item id `elem:<id>_power`).
- [ ] `items/<id>_cape.json`, `items/<id>_chestplate.json`, `items/<id>_pants.json`, `items/<id>_boots.json`: identifier, display name, icon, `minecraft:repairable` wool; keep the `menu_category` group and the `minecraft:wearable` slot.
- [ ] `recipes/<id>_power.json`, `recipes/<id>_cape.json`, `recipes/<id>_chestplate.json`, `recipes/<id>_pants.json`, `recipes/<id>_boots.json`: own wool colour + own ingredient (see the recipe tables above; no two recipes may share the same inputs, so pick a wool/ingredient pair nobody uses).
- [ ] Only for a projectile special: `entities/<id>_ball.json` (copy `ice_ball.json`, no JSON damage; identifier = the element's `special.projectile`).
- [ ] Only if it adds a block (like poison's puddle): `blocks/<block>.json` and `loot_tables/blocks/<block>.json`, registered in the element's `onStartup`.

Resource pack (`packs/RP/`):
- [ ] `particles/*.json`: every particle the element file names (stream, stream extra, hand, fly, trail, ball trail, burst...), identifiers `elem:<name>`. Copy the matching ones of another element; streams keep lifetime 0.4-0.55 and drag 0.6 (the script sets speed = range / 0.41).
- [ ] `attachables/<id>_cape.json` (copy one: identifier, `item` condition, `default` texture `textures/models/armor/<id>_cape`; the eye block is shared, see B), `attachables/<id>_chestplate.json`, `<id>_pants.json`, `<id>_boots.json` (identifier, `item` condition, textures `<id>_armor_1` / `<id>_armor_2`).
- [ ] Only for a projectile special: `entity/<id>_ball.entity.json` (client entity: vanilla look, or `geometry.item_sprite` with any texture).
- [ ] Only if it adds a block: its model in `models/blocks/` (best generated by `extras()`), plus the shared block entries in B.
- [ ] Textures: run `node Souls-RNG/art/make-textures.mjs` **after** the art list in B has the id. It writes `textures/items/<id>_power.png`, `<id>_cape.png`, `<id>_chestplate.png`, `<id>_pants.png`, `<id>_boots.png`, `textures/models/armor/<id>_cape.png`, `<id>_armor_1.png`, `<id>_armor_2.png`, `elem_eyes_<id>.png`, and rewrites `souls_preview.png` (the preview grows a column). A helper without the shared list edit checks its art with `node Souls-RNG/art/make-textures.mjs --try <id>`: it adds the id at the end of the list for that run only and writes the preview to `souls_preview_<id>.png` instead (git-ignored by `Souls-RNG/.gitignore`); it still writes the element's own PNGs. Used for Earth, Nature and Light, and for Shadow, Lava and Crystal (2026-12-21). Never hand-edit generated PNGs.

### B. Shared files (the main session edits these once per element, after the helpers finish)

- [ ] `src/elements/index.ts`: ONE import line and ONE entry at the **end** of `ELEMENTS` (order = `/elem:suit` choices; keep it equal to the art list and the eye index).
- [ ] `art/make-textures.mjs`: the id at the end of `ELEMENT_IDS` (one line), then run it.
- [ ] `packs/RP/attachables/*_cape.json`, **every** cape (old and new): add `"eyes_<id>": "textures/models/armor/elem_eyes_<id>"` to `textures`, and one more step in the `pre_animation` `variable.elem_eye` chain (`... 'elem:<id>_power') ? 7.0 : 0.0` for the 7th element; the number = the element's position in the list).
- [ ] `packs/RP/render_controllers/elem_eyes.render_controllers.json`: `"Texture.eyes_<id>"` at the end of `Array.eyes` (same position as the number above; `math.max(variable.elem_eye - 1.0, 0.0)` needs no change).
- [ ] `packs/RP/textures/item_texture.json`: `elem_<id>_power`, `elem_<id>_cape`, `elem_<id>_chestplate`, `elem_<id>_pants`, `elem_<id>_boots` -> `textures/items/<id>_...`.
- [ ] `packs/RP/texts/en_US.lang`: `item.elem:<id>_power`, `_cape`, `_chestplate`, `_pants`, `_boots` names, and `entity.elem:<id>_ball.name` for a ball.
- [ ] `packs/BP/item_catalog/crafting_item_catalog.json`: `elem:<id>_cape`, `_chestplate`, `_pants`, `_boots` at the end of the `elem:capes`, `elem:chestplates`, `elem:pants`, `elem:boots` groups (the power item sits in the Equipment tab by its own `menu_category`, no group).
- [ ] Only if it adds a block: `packs/RP/blocks.json` (sound), `packs/RP/textures/terrain_texture.json` (texture), `tile.elem:<block>.name` in `en_US.lang`, and `SLIME_PUDDLE`-style ids that shared ground checks must know in `src/core/blocks.ts` (a temporary block goes in `NOT_GROUND`, like `EARTH_PILLAR`, `LIGHT_SPOT`, `MAGMA_POOL`, `CRYSTAL_CAGE` and `WARP_PAD`, so nothing is put on top of it; export the id if the element file needs it, as `lava.ts` / `crystal.ts` / `void.ts` import `MAGMA_POOL` / `CRYSTAL_CAGE` / `WARP_PAD`).
- [ ] Only for a new world setting: `src/core/settings.ts` (`SETTING_DEFAULTS` + `SETTING_HELP`). An element that reuses a setting may need its help text updated (Lava: `fireresistance` -> "Fire and Lava Power keep you from burning", and `main.ts` gives a `fire_resistance` `holderEffect` only while it is on).
- [ ] `packs/BP/manifest.json` and `packs/RP/manifest.json` `description` (lists the elements). Never touch versions or UUIDs.
- [ ] Docs: this file (What/Status, Items, Capes and Armour recipe tables, Block effects, Tunables), `README.md` (kid-facing tables: powers, recipes, capes, eye colours), sub-folder `AGENTS.md` files that list elements or counts (`packs/BP/items/`, `recipes/`, `entities/`, `packs/RP/particles/`, `attachables/`, `entity/`, `textures/items/`, `textures/models/armor/`, `render_controllers/`).
- [ ] Check: `grep -rn lightning Souls-RNG/packs Souls-RNG/src Souls-RNG/art` lists every place an element id appears; the new id should appear in the same shared files.
- [ ] `npm run build -- Souls-RNG`, `npm run check`, deploy, test in game, then commit.

## Layout

| Path | What |
|---|---|
| `src/main.ts` | Script entry: shared tunables at the top, streams, specials, flying, landing splash, trail, hand effects, holder loop, `/elem:suit`, `/elem:settings` |
| `src/core/` | Shared code: `types.ts` (`Element`, specials), `items.ts` (which item gives which element: power items and weapons, `elementOfItemId`), `helpers.ts` (damage, effects, push, area, particles, `safe`), `settings.ts` (world settings), `blocks.ts` (shared block-effect helpers, temporary block ids) |
| `src/elements/` | One file per element (`fire.ts` ... `water.ts`, `earth.ts`, `nature.ts`, `light.ts`, `shadow.ts`, `lava.ts`, `crystal.ts`, `void.ts`, `soul.ts`) and `index.ts`, the `ELEMENTS` registry |
| `packs/BP/` | Behavior pack: manifest, `items/` (71: fourteen powers, fourteen capes, fourteen each of chestplate, pants, boots, the Fire Sword), eight projectile `entities/` (fire, ice, wind, poison, water, nature balls, the shadow orb, the crystal ball), 71 `recipes/`, `item_catalog/` (Capes, Souls Chestplates, Souls Pants, Souls Boots, Souls Weapons groups), `blocks/` (six: slime puddle, earth pillar, light spot, magma pool, crystal cage, warp pad), `loot_tables/` (their empty loot) |
| `packs/RP/` | Resource pack: eight projectile client entities, particles (136 files; Ice's sprite sheet in `textures/particle/`), item icons, names; capes and armour: `attachables/` (56), `models/entity/` (`elem_cape`, `elem_eyes`, Ice's `elem_icicle` projectile), `animations/` (cape swing, icicle flight), `render_controllers/` (`elem_cape`, `elem_eyes`), `textures/models/armor/`; blocks (slime puddle, earth pillar, light spot, magma pool, crystal cage, warp pad): `blocks.json`, `models/blocks/`, `textures/terrain_texture.json`, `textures/blocks/` |
| `art/make-textures.mjs` | Loops over the element list and draws the power, cape, armour and weapon icons, the cape, armour and eye textures, the cape and eye geometries, both pack icons, `souls_preview.png` |
| `art/make-landing-particles.mjs` | Writes the 15 landing splash particles `packs/RP/particles/land_*.json` (one per element plus crystal's shards) |
| `art/lib.mjs`, `art/gear.mjs` | PNG writer, image and grid helpers; cape, armour and eye drawers for any element |
| `art/elements/` | One art spec per element (colours, icon, cape pattern, emblem, eyes); `extras()`: `poison.mjs` draws the slime puddle texture and geometry, `earth.mjs` the stone pillar texture, `nature.mjs` the seed ball texture, `light.mjs` the (transparent) light spot texture and geometry, `shadow.mjs` the black hole orb texture, `lava.mjs` the magma pool texture and geometry, `crystal.mjs` the crystal ball and crystal cage textures, `void.mjs` the warp pad texture and geometry |
| `souls_preview.png` | Fire icon, stream and fireball, then rows of the fourteen power, cape, chestplate, pants and boots icons and a row of the weapons (so far the Fire Sword, in the fire column), for the README. `souls_preview_<id>.png` (from `--try <id>`) is scratch, git-ignored by `.gitignore` |
| `tsconfig.json` | Extends `../tsconfig.base.json` |
| `build/` | Compiled script, git-ignored |

## How to use

- Deploy: `npm run deploy -- Souls-RNG` in the repo root (agents: only via the user's Terminal panel). Deploys as `Souls-RNG-BP` / `Souls-RNG-RP`.
- Script tunables: edit `src/main.ts` (shared) or `src/elements/<id>.ts` (one element), deploy, `/reload`. JSON or texture changes: deploy, reopen the world.
- Header UUIDs: BP `727c4471-6f12-4392-917d-cd9971b99c71`, RP `b8b1c2c9-aada-4823-8e52-d7666a988fcc`.
- Before sharing to the iPad: bump the repo version with `npm run version:set` in the repo root (never hand-edit a manifest version).

## Untested assumptions (check in the first game test)

Fire Sword (2026-12-21): **confirmed in game as a whole** ("Works", 2026-12-21). Not reported one by one, so still open:
- Attack swings and hits mobs for sword damage (`minecraft:damage` 6: whether Bedrock adds the fist's 1 is unclear) while use still starts the flame stream, and sneak + use throws the fireball; the hand particles, flying, trail, Fire Resistance, eye colour and set bonuses work with the sword as with Fire Power.
- No durability: it never loses durability or breaks.
- It can be enchanted at an enchanting table and anvil (slot `sword`); Fire Aspect / Sharpness apply.
- The recipe (Fire Power / diamond / stick) shows and crafts; `unlock` by a custom item (`elem:fire_power`) shows it in the recipe book.
- The icon reads as a gladius in the hand and in the inventory; the "Souls Weapons" group shows in the Equipment tab.

Soul (2026-12-21): **confirmed in game as a whole** ("I love this", 2026-12-21). Not reported one by one, so still open:
- The spirit wolves read as wolves: 22 soul flame sprites a tick per wolf placed by `particle_motion_parametric` with variables from the script (`variable.wolf_dx/_dz/_step/_fade`), plus two eye dots. Parts are picked at random per sprite, so the shape may look patchy or flicker; if so, raise the count in `soul_wolf.json` or the lifetime (0.1-0.16 s). Heading: the head should point where the wolf runs.
- Following the ground over slopes, steps, grass and water; climbing walls (ghost climb) and gliding down cliffs look all right; they don't get lost (stuck -> give up / jump back).
- Bites land on small and big mobs (bite range 1.3 flat from the mob's feet position; very big mobs like iron golems or ravagers may need more).
- `mob.wolf.whine` at pitch 0.5 as a howl (no vanilla howl sound exists), `mob.wolf.bark` at 0.6, `particle.soul_escape` (stream sound, fly sound, puffs), `dig.soul_sand` (landing), `fire.ignite` (stream start): may be loud or quiet.
- The drain heal shows (`elem:soul_drain`) and the cap holds (half a heart a second from the stream).
- Block effects: soul fire set by script on soul sand stays as soul fire (vanilla turns fire into soul fire on soul blocks; ours is placed as `soul_fire` directly), whether it burns out by itself or keeps burning, and that sand -> soul sand works on the stream's end.
- The vanilla soul escape flipbook (`textures/particle/soul`, 16x176) shows in our particles (`soul_wisp`, `soul_puff`).


Void (2026-12-21): **confirmed in game as a whole** ("Works", 2026-12-21): the power (rift beam with mob blinks, blink and swap, flying, trail, hand particles), its cape, armour and eyes (index 13), recipes, no fall damage, and warp pads with `blockeffects`. Not reported one by one, so still open:
- A big mob (a ravager, an iron golem) swapped into the player's spot, or the player swapped into a small mob's tight spot (a silverfish in a 1-high gap): the swap checks no room at either end and may leave someone stuck in a wall.
- Mounted players: a swap or blink while riding, or a ridden mob swapped (`teleport` may dismount or fail).
- How the warp pad looks (`blend` swirl 1 px above the ground, glow 7) and whether the motes show; pets travelling by pad.
- Reading the main hand's equipment inside `world.beforeEvents.entityHurt` (a read-only before-event) works; if it throws, the `holderTick` backup (held within 15 ticks) covers it.
- Emitter offset randomness in the new particles (hand, warp swirl, pad motes) looks right on the iPad.

Shadow, Lava and Crystal (2026-12-21): **confirmed in game as a whole** ("All three work", 2026-12-21): the three powers (streams, specials, flying, trails, hand particles), their capes, armour and eyes (index 10-12), recipes, and block effects, so the black hole (pull, core damage, collapse), the eruption, the crystal ball and cage, both new blocks with named-tick removal, Shadow's flying invisibility and the second `--try` batch work. Crystal's new wispy hand particles: the user confirmed they look good. Not reported one by one, so still open:
- Dropped items and xp orbs pulled by `clearVelocity` + `applyImpulse` really gather under the hole (not reported).
- Amethyst buds and clusters face the right way (`minecraft:block_face` = the face of the support block they sit on, pointing away from it) on walls, floors and ceilings.
- How the crystal cage block looks (`blend` full block, see-through from inside and outside), and how far its light 5 and the magma pool's light 10 reach.
- Sound volumes: `mob.warden.sonic_boom` (0.6), `mob.warden.sonic_charge`, `portal.portal`, `beacon.ambient` / `beacon.deactivate`, `mob.magmacube.big`, `random.explode` (0.8), `liquid.lava`, `liquid.lavapop`, the amethyst sounds (`chime.amethyst_block`, `place.` / `hit.` / `break.amethyst_cluster`, `place.` / `break.amethyst_block`); may be loud or quiet.
- Slowness VII (`CRYSTAL_ROOT_LEVEL`) on flying mobs (phantoms, bees, ghasts, vexes): may do little; flyers next to the black hole may not be pulled much either.
- Invisibility hides the player's body while the worn suit, cape and the power in hand stay visible (vanilla behaviour), and it ends right away on landing.
- Magma pools hurting mobs standing in them every half second; cages and pools going away after leaving and reopening the world.
- Lava damage (`EntityDamageCause.lava`) on fire-immune mobs (should do nothing) and on mobs with Fire Resistance.

Earth, Nature and Light (2026-12-21): **confirmed in game as a whole** ("All three work", 2026-12-21): the three powers (streams, specials, flying, trails, hand particles), their capes, armour and eyes, recipes, and their block effects (stone pillars, plant growth, light spots), so the instant specials, the seed ball, both new blocks with named-tick removal and the `--try` art workflow work. Not reported one by one, so still open:
- Slowness VII (`NATURE_BALL_ROOT_LEVEL` 7) really roots walking mobs; on flying mobs (phantoms, bees, ghasts) it may do little.
- Script damage with `EntityDamageCause.thorns` hurts every mob normally (vanilla uses it for Thorns and guardian spikes).
- Nature's pull (a push toward you) on heavy or knockback-resistant mobs; the holder Regeneration timing.
- Night Vision topped up at 15 s never blinks, and fades about 15 s after letting go.
- The light spot is fully invisible from every angle (only the mote shows); how far light level 13 reaches.
- Pillars and light spots still go away after leaving and reopening the world (named ticks saved with the chunk; `onTick` backup otherwise).
- Earth pillars never rise inside a mob or player (`occupied`; a dropped item stops one too), stop at the right height, crumble top first.
- `matches({ families: ["undead"] })` catches every undead (zombie and skeleton horses too).
- Sounds: `mace.heavy_smash_ground`, `dig.deepslate`, `dig.stone`, `dig.gravel`, `hit.gravel`, `step.gravel`, `item.bone_meal.use`, `step.azalea_leaves`, `step.cherry_leaves`, `break.azalea`, `block.sweet_berry_bush.hurt`, `entity.snowball.throw`, `beacon.activate`, `chime.amethyst_block`, `block.enchanting_table.use` (all from the vanilla list).
- Heat-bar label colours `§n` (Earth, copper brown) and `§g` (Light, Minecoin gold).

New elements (2026-12-20), not yet seen in game:
- Every new particle (looks, sizes, colours), especially: spinning swirls (`particle_initial_spin` on `uv [24..40, 64]`), the lightning bolt segments (`textures/particle/pixel`, `lookat_y`, 0.5-block steps) and the flash (glow sprite `uv [32, 16]` size 32).
- The new projectile looks: `snowball` material + `geometry.item_sprite` + `controller.render.item_sprite` with `slimeball`, and our own `textures/items/water_power`; the vanilla wind charge look (`breeze_wind` material, `geometry.wind_charge`, `animation.wind_charge.rotate`, `controller.render.wind_charge`) on a custom id. The wind charge render controller hides the model for its first 0.2 s.
- Balls with only `remove_on_hit` (no `impact_damage`) still fire `projectileHitEntity` on mobs (vanilla ender pearl works this way).
- `applyKnockback` pushes mobs as strongly as tuned (wind, water); mobs with knockback resistance move less.
- `minecraft:wind_explosion_emitter` spawned by script shows the vanilla wind burst.
- Sounds: `mob.breeze.*`, `bubble.pop`, `bubble.up`, `block.copper_bulb.turn_on/off`, `random.swim` as stream/fly sounds; thunder volume 0.6 (may be loud or quiet).
- Recipes: `minecraft:breeze_rod` and `minecraft:poisonous_potato` as ingredients.

Capes (2026-12-20), not yet seen in game:
- The custom-geometry attachable binds to the player: bones named `body` / `head` follow the player's bones (strong evidence: vanilla elytra and armor work this way), the child bones `elem_cape` / `elem_hood` show at the right place, and nothing else of the player is hidden.
- Which face is outside: the cape's +z face (pattern) should face backwards and its -z face (lining) the back. If the pattern shows on the inside, swap `south`/`north` in `capeTexture`.
- Swing direction: positive x rotation should swing the cape's bottom backwards (from zombie arms: -90 points forward). If it swings into the legs, flip the sign in `packs/RP/animations/elem_cape.animation.json`.
- `query.modified_move_speed`, `query.is_on_ground`, `query.is_sneaking`, `query.life_time` in an attachable read the wearer (vanilla elytra and bow attachables use wearer queries).
- Verified 2026-12-20: `c.is_first_person` does NOT work in an attachable render controller (Molang error). Also verified: the `item` condition with `query.is_item_name_any` stops the cape model being drawn in the hand.
- A skin with its own cape (Minecoin/Minecon capes): both capes may overlap a bit (the vanilla cape is at z 2-3, ours 2.5-3.5).
- `minecraft:repairable` with wool on an anvil. (The `elem:capes` creative group works, 2026-12-20.)
- Bonus: `EquipmentSlot.Head` returns the cape (checked in `index.d.ts`, not in game).

Cape slot move, armour and eyes (2026-12-20), not yet seen in game:
- The hooded cape in the **helmet slot**: the cape (bone parented to `body`) still hangs from the shoulders, the `slot.armor.head` item condition shows the icon when held, and the skin's own helmet layer hiding (`helmet_layer_visible = 0`) looks fine. Capes already in a world's chest slots stay there until moved (a chest-slot cape then shows no model, because the item condition asks for the head slot).
- Armour: the four pieces drawn together (hood over a chestplate, pants under boots), held pieces show their icon (`item` condition per slot), textures the right way round (emblem on the front, belt at the waist), the three creative groups, repair with wool on an anvil, the recipes in the recipe book.
- Full set: Resistance I appears only with all four pieces of the held power's element.
- Eyes: shown at the right place on a standard skin (row 4 of the face; skins with eyes elsewhere get them slightly off), the colour follows the power in the main hand, hidden with no power, a second geometry + render controller work on a worn attachable, `ignore_lighting` makes them glow in the dark, `pre_animation` variables read the wearer's hand (vanilla shield attachable does this).

Wind tornado (2026-12-21): **confirmed in game as a whole** ("Works", 2026-12-21). Not reported one by one, so still open:
- The swirl funnel reads as a spinning tornado (parametric orbit with `variable.tornado_*` from the script, `rotation` in `particle_motion_parametric`), and following the moving foot doesn't look smeared.
- `applyKnockback` every 3 ticks on mobs that are already in the air lifts and spins them smoothly (it replaces their speed); heavy or knockback-resistant mobs (iron golems, ravagers) barely move.
- Items and xp orbs swirl with `clearVelocity` + `applyImpulse` and are not picked up by the vortex in a weird way; the fling clears the area.
- Drifting over grass, snow layers, flowers and slopes; stopping and turning at walls and cliffs; ending at water.
- `mob.breeze.whirl` at pitch 0.7 sounds like a howl.

Block effects (2026-12-21), not yet seen in game (test with `/elem:settings blockeffects true` in a throwaway world):
- `minecraft:tick` + `onTick` runs for a block placed by script (`setType`), and `scheduleNamedTick` / `onNamedTick` dry puddles up (also after leaving and reopening the world: named ticks should be saved with the chunk; if not, the `onTick` backup schedules a new one).
- The puddle looks right: see-through green splat 1 px above the ground (`blend`, only the `up` face in the geometry), no item in creative, breaks instantly with no drop, water washes it away.
- `groundUnder` (2026-12-21): the old 0.6-block downward ray never matched in game (no fire or slime at all); it now checks the id of the block below (`NOT_STANDABLE_PARTS`: torches, rails, flowers, carpets, slabs, fences, leaves... are not ground).
- `setblock ... air destroy` from `dimension.runCommand` drops the plant's normal loot (grass: sometimes seeds; tall grass: both halves go).
- Frosted ice melts back to water by itself (in Java it needs some light; in the dark it may stay); fire on stone burns out by itself.
- Fire can spread to wooden builds: the setting help says so; keep it off in the kids' worlds unless wanted.
- Cost: a fireball/ice/wind/water ball reads up to ~270 blocks (radius 4 sphere) once; should be unnoticeable.

- **Holding:** `minecraft:use_modifiers` alone (no food/throwable/shooter) makes the item usable for `use_duration` and fires `itemStartUse` / `itemStopUse`. The 1.26.50 schema's `start_using` field suggests so, but it's not proven. If it doesn't, the tap burst backup still works; next fix would be a chargeable `minecraft:throwable` or a toggle.
- `onUse` of the custom component fires for a usable item (and while sneaking). If not, the fireball still comes from `itemStartUse` + sneaking.
- iPad: long-press triggers "use" continuously like holding right-click.
- The particle reads `variable.stream.speed` / `direction_*` set by script `MolangVariableMap.setSpeedAndDirection`, including inside the emitter `direction` expressions.
- Vanilla client resources reused by the fireball: material `fireball`, `geometry.fireball`, `animation.actor.billboard`, `controller.render.fireball`, `textures/items/fireball` (all used by vanilla `small_fireball.entity.json` in the samples).
- Fireball hit events: `projectile.id` may not be readable after `remove_on_hit`; the "blast where it last was" backup covers that.
- `applyDamage` with cause `fire` is ignored by fire-immune mobs (blaze, magma cube, wither skeleton...) and by anyone with Fire Resistance. That's on purpose.
- With `PVP` on, a player holding Fire Power is immune to other players' fire (Fire Resistance).

Ice rework (2026-12-21, ice instead of snow): **confirmed in game as a whole** ("Works", 2026-12-21). Not reported one by one, so still open:
- The icicle (`geometry.elem_icicle`, `arrow` material, `controller.render.arrow`) shows, flies **point first** and turns with its path (`query.target_x_rotation` / `target_y_rotation` on a script-shot projectile). If it flies tail first, flip `ICICLE_CUBES` in `art/elements/ice.mjs`; if it doesn't turn at all, fall back to a billboard sprite.
- Ice's own particle sheet `textures/particle/elem_ice_shards` (a new RP folder, not a vanilla path) loads; shards read as ice, glints and mist look glassy with `particles_blend`; the frost ring reaches about the blast radius; `elem:ice_shell` sits on the mob's box (`variable.shell_w` / `shell_h` in `half_dimensions` and `offset`).
- Sounds `block.ice.place` (stream start), `block.ice.hit` (stream loop), `block.ice.step` (flying), `entity.ice_ball.throw` (icicle throw), `block.ice.break` + `random.glass` (shatter): all in the 1.26.70 samples' `sound_definitions.json`; loudness and feel unchecked.
- Recipes with `minecraft:ice` (power and gear) show in the recipe book and unlock with ice.

## Ideas / later (no code yet)

- ~~**Teleporting**~~ **done (2026-12-21) as the Void element.** The first idea for Shadow's special was a teleport; the user's son asked for a black hole instead, and the user said teleporting is "a great feature too" to include later. Of the two options the user chose a separate **Void** element (blink where you look, swap with a mob, warp pads); the other option, a **Shadow Cape bonus** (with the matching cape, sneak + jump blinks a few blocks), is not needed and dropped.

## Related

- `../AGENTS.md` — repo workflow and rules
- `../Ninja-Pack/` — projectile entity and particle patterns this follows
- `../../../04-Reference/Minecraft-Bedrock/powers-and-held-use.md` — held-use items, start/stop use events, shooting projectiles, explosions without block damage
