# Minecraft-Mods/Cooper-City-Food

**What:** Bedrock add-on with **food for Cooper City** (`furn:` items): coffee, hot cocoa, latte, blueberry muffins, chocolate chip cookies and croissants from the coffee shop; bread loaves, red apples, bananas, cheese wedges and milk cartons from the grocery store. 11 items, all eatable.
**Why:** The goods Cooper City's shops sell for Cooper Coins (since 2026-12-28, Core's `shops.ts`). They are also in the creative inventory and most can be crafted.
**Cooper City Core** (`../Cooper-City-Core/`): the BP manifest depends on Core's BP like every Cooper City add-on, so turning this one on turns Core on. Nothing here needs Core's script (plain food items; Core's shops sell them); the icons are drawn by Core's art generators.
**Changelog:** `CHANGELOG.md`; PRs add a change file in `../changes/` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** new 2026-12-26; GameTests pass (every food is eaten by a simulated player); not yet seen in game.

## Facts

- No script of its own (no `src/`, no `tsconfig.json`), no blocks, no models.
- Deploys as `Cooper-City-Food-BP` / `Cooper-City-Food-RP`.
- BP header `2db9a9db-67e5-4e1d-86ff-4ec3d7e09eec` (data module `91fd9097-1cff-42aa-b40d-73661e69ac20`); RP header `a9cbeb1a-0a6b-4cbc-83ae-afcff261b845` (resources module `966131b2-d885-40e0-af73-4412eb92ab1e`). BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats: items 1.26.70, recipes 1.20.10, item catalog 1.26.50. One creative group, `furn:food` ("Food", Items tab), coffee shop first, then grocery.
- Every item: `minecraft:food`, `minecraft:use_modifiers` (`start_using` `always`, `use_duration` 1.6, `movement_modifier` 0.35: the vanilla apple's values), `minecraft:use_animation`, tag `minecraft:is_food`. Solid food stacks to 64; drinks stack to 16 and have `can_always_eat` (you can drink with a full hunger bar).
- Pack icon: the coffee shop counter under a striped awning, two takeaway coffees, croissants, a grocery bag; `foodPackIcon()` in `../Cooper-City-Core/art/pack-icons.mjs`.

## Items

Nutrition is hunger points (2 = one drumstick); saturation is the `saturation_modifier` (vanilla: apple 0.3, bread 0.6, cookie 0.1).

| Id | Name | Nutrition | Saturation | Animation | Recipe (crafting table) |
|---|---|---|---|---|---|
| `furn:takeaway_coffee` | Coffee | 2 | 0.3 | drink | Shaped `CW / PP`: cocoa beans, water bucket, 2 paper -> 4 (+ the empty bucket) |
| `furn:hot_cocoa` | Hot Cocoa | 4 | 0.6 | drink | Shaped `CM / SP`: cocoa beans, milk bucket, sugar, paper -> 4 (+ the empty bucket) |
| `furn:latte` | Latte | 3 | 0.4 | drink | Coffee + Milk Carton -> 2 |
| `furn:blueberry_muffin` | Blueberry Muffin | 5 | 0.6 | eat | Wheat + sugar + egg + sweet berries -> 4 |
| `furn:chocolate_chip_cookie` | Chocolate Chip Cookie | 2 | 0.1 | eat | Wheat + cocoa beans + sugar -> 4 |
| `furn:croissant` | Croissant | 4 | 0.6 | eat | 2 wheat + egg -> 2 |
| `furn:bread_loaf` | Bread Loaf | 6 | 0.6 | eat | 4 wheat -> 1 |
| `furn:red_apple` | Red Apple | 4 | 0.3 | eat | Apple -> 1 |
| `furn:banana` | Banana | 4 | 0.3 | eat | None (creative inventory; the shops will sell it) |
| `furn:cheese_wedge` | Cheese Wedge | 4 | 0.6 | eat | Shaped: a milk bucket alone -> 4 (+ the empty bucket) |
| `furn:milk_carton` | Milk Carton | 2 | 0.3 | drink | Shaped `M / P`: milk bucket above paper -> 4 (+ the empty bucket) |

- **Buckets:** a recipe doesn't give a bucket back by itself. Vanilla cake lists the empty buckets as extra results (`"result": [cake, {bucket x3}]`, shaped, the milk bucket as `minecraft:bucket` data 1), so the four bucket recipes here are shaped and do the same (water bucket = data 8). *(untested in game, 2026-12-26)*
- **No clash with vanilla recipes:** vanilla bread is 3 wheat in a row and cookies are wheat, cocoa beans, wheat in a row (both shaped); the recipes here use other counts or an extra ingredient.

## Where things live

| Here (Food) | In Core |
|---|---|
| `packs/BP/items`, `recipes`, `item_catalog` | Nothing in the script |
| `packs/RP/textures/items` + `item_texture.json` (icons), `texts/en_US.lang` | `art/food-icons.mjs` (the 11 icons, mostly as pixel maps) and `foodPackIcon()` in `art/pack-icons.mjs`; `art/make-textures.mjs` writes them **into this add-on** |

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Food`. Agents deploy only via the user's Terminal panel.
- Tests: `npm run gametest` runs `cooper-city-food:every_item_is_food` (the pack's items match the table, each has `minecraft:food` with its nutrition), `hungry_players_eat_every_food` (a simulated player per food at hunger 6 holds use: nothing eaten after 1 s, then hunger rises by the nutrition, the stack goes 2 -> 1) and `full_players_like_vanilla_apple` (a full player drinks a coffee, and a muffin does what a vanilla apple does; simulated players skip the "not hungry" check, so that one stays an in-game check). A new food: add it to `FOODS` in `../gametest/src/cooper-city-food.ts`.
- Changed an icon: edit `../Cooper-City-Core/art/food-icons.mjs` and run `node Cooper-City-Core/art/make-textures.mjs`. A new food also needs its entry in `packs/RP/textures/item_texture.json`.

## Check in game

Not visible to the GameTests: how the icons look in the hotbar and in the hand, the eat and drink animations and sounds, that solid food can't be eaten with a full hunger bar while drinks can, that the group "Food" shows in the creative Items tab, and that every recipe works at a crafting table, above all that the **empty bucket comes back** from Coffee, Hot Cocoa, Cheese Wedge and Milk Carton.

## Follow-ups

- **Bag of Groceries** (one item that gives several foods when used): no item component can hand out several items, so it needs a script (Core's, or a custom component here). Not in this add-on yet.
- **Milk Carton clearing effects** like a milk bucket: also needs a script (the stable `minecraft:food` has no effect removal). For now it is a plain drink.
- **Empty cups and cartons** after drinking (`using_converts_to`): left out, so drinks just get used up.
- **Shops** sell these for Cooper Coins since 2026-12-28: the barista and the grocer (Core's `shops.ts`; "Shops" in `../Cooper-City-Life/AGENTS.md`). A new food for a shop: a row in `SHOPS` there.

## Related

- `../Cooper-City-Core/AGENTS.md` and `../Cooper-City-Core/art/AGENTS.md` — the art generators
- `../Cooper-City-Kitchen/AGENTS.md` — the kitchen these foods belong with
- `../AGENTS.md` — "Cooper City bundle" plan, build and PR routine
