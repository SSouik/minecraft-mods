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

Item ids checked in `vendor/bedrock-samples/metadata/vanilladata_modules/mojang-items.json`. A water bucket was avoided (unclear whether crafting gives the bucket back).

## Related

- `../items/`
