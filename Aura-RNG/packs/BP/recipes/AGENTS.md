# Aura-RNG/packs/BP/recipes

**What:** Shaped crafting-table recipes, one per power item, all the same shape: one ingredient at top, left and right, one in the middle, one at the bottom -> 1 item. Each unlocks when the player has the side ingredient.

| File | Top, left, right | Middle | Bottom |
|---|---|---|---|
| `fire_power.json` | `minecraft:blaze_powder` | `minecraft:fire_charge` | `minecraft:gold_ingot` |
| `ice_power.json` | `minecraft:snowball` | `minecraft:packed_ice` | `minecraft:gold_ingot` |
| `wind_power.json` | `minecraft:feather` | `minecraft:breeze_rod` | `minecraft:gold_ingot` |
| `poison_power.json` | `minecraft:spider_eye` | `minecraft:poisonous_potato` | `minecraft:gold_ingot` |
| `lightning_power.json` | `minecraft:copper_ingot` | `minecraft:lightning_rod` | `minecraft:glowstone_dust` |
| `water_power.json` | `minecraft:kelp` | `minecraft:lapis_lazuli` | `minecraft:gold_ingot` |

**Capes** (`<element>_cape.json`, added 2026-12-20): shape `" W "`, `"WXW"`, `"WXW"` (a hood on top, the cape below): 5 wool + 2 of the element's cheap ingredient -> 1 cape. Unlocks with the wool.

| File | Wool (W) | Ingredient (X) |
|---|---|---|
| `fire_cape.json` | `minecraft:red_wool` | `minecraft:blaze_powder` |
| `ice_cape.json` | `minecraft:light_blue_wool` | `minecraft:snowball` |
| `wind_cape.json` | `minecraft:white_wool` | `minecraft:feather` |
| `poison_cape.json` | `minecraft:green_wool` | `minecraft:spider_eye` |
| `lightning_cape.json` | `minecraft:blue_wool` | `minecraft:copper_ingot` |
| `water_cape.json` | `minecraft:cyan_wool` | `minecraft:kelp` |

Item ids checked in `vendor/bedrock-samples/metadata/vanilladata_modules/mojang-items.json`. A water bucket was avoided (unclear whether crafting gives the bucket back).

## Related

- `../items/`
