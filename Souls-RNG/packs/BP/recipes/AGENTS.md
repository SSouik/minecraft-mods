# Souls-RNG/packs/BP/recipes

**What:** Shaped crafting-table recipes, one per power item, all the same shape: one ingredient at top, left and right, one in the middle, one at the bottom -> 1 item. Each unlocks when the player has the side ingredient.

| File | Top, left, right | Middle | Bottom |
|---|---|---|---|
| `fire_power.json` | `minecraft:blaze_powder` | `minecraft:fire_charge` | `minecraft:gold_ingot` |
| `ice_power.json` | `minecraft:ice` | `minecraft:packed_ice` | `minecraft:gold_ingot` |
| `wind_power.json` | `minecraft:feather` | `minecraft:breeze_rod` | `minecraft:gold_ingot` |
| `poison_power.json` | `minecraft:spider_eye` | `minecraft:poisonous_potato` | `minecraft:gold_ingot` |
| `lightning_power.json` | `minecraft:copper_ingot` | `minecraft:lightning_rod` | `minecraft:glowstone_dust` |
| `water_power.json` | `minecraft:kelp` | `minecraft:lapis_lazuli` | `minecraft:gold_ingot` |
| `earth_power.json` | `minecraft:flint` | `minecraft:cobblestone` | `minecraft:gold_ingot` |
| `nature_power.json` | `minecraft:bone_meal` | `minecraft:oak_sapling` | `minecraft:gold_ingot` |
| `light_power.json` | `minecraft:glowstone_dust` | `minecraft:sunflower` | `minecraft:gold_ingot` |
| `shadow_power.json` | `minecraft:ender_pearl` | `minecraft:obsidian` | `minecraft:gold_ingot` |
| `lava_power.json` | `minecraft:magma_cream` | `minecraft:magma` (magma block) | `minecraft:gold_ingot` |
| `crystal_power.json` | `minecraft:amethyst_shard` | `minecraft:amethyst_block` | `minecraft:gold_ingot` |
| `void_power.json` | `minecraft:ender_eye` | `minecraft:diamond` | `minecraft:gold_ingot` |
| `soul_power.json` | `minecraft:soul_sand` | `minecraft:soul_lantern` | `minecraft:gold_ingot` |

**Capes** (`<element>_cape.json`, added 2026-12-20): shape `" W "`, `"WXW"`, `"WXW"` (a hood on top, the cape below): 5 wool + 2 of the element's cheap ingredient -> 1 cape. Unlocks with the wool.

| File | Wool (W) | Ingredient (X) |
|---|---|---|
| `fire_cape.json` | `minecraft:red_wool` | `minecraft:blaze_powder` |
| `ice_cape.json` | `minecraft:light_blue_wool` | `minecraft:ice` (snowball until the ice rework, 2026-12-21) |
| `wind_cape.json` | `minecraft:white_wool` | `minecraft:feather` |
| `poison_cape.json` | `minecraft:green_wool` | `minecraft:spider_eye` |
| `lightning_cape.json` | `minecraft:blue_wool` | `minecraft:copper_ingot` |
| `water_cape.json` | `minecraft:cyan_wool` | `minecraft:kelp` |
| `earth_cape.json` | `minecraft:brown_wool` | `minecraft:flint` |
| `nature_cape.json` | `minecraft:lime_wool` | `minecraft:wheat_seeds` |
| `light_cape.json` | `minecraft:yellow_wool` | `minecraft:glowstone_dust` |
| `shadow_cape.json` | `minecraft:black_wool` | `minecraft:ender_pearl` |
| `lava_cape.json` | `minecraft:orange_wool` | `minecraft:magma_cream` |
| `crystal_cape.json` | `minecraft:magenta_wool` | `minecraft:amethyst_shard` |
| `void_cape.json` | `minecraft:cyan_wool` | `minecraft:ender_eye` |
| `soul_cape.json` | `minecraft:light_blue_wool` | `minecraft:soul_torch` |

**Armour** (`<element>_chestplate.json`, `_pants.json`, `_boots.json`, added 2026-12-20): the same wool (W) and ingredient (X) per element as the capes, vanilla armour shapes, unlock with the wool. Chestplate `"W W"`, `"WXW"`, `"WWW"` (7 wool + 1); pants `"WXW"`, `"W W"`, `"W W"` (6 wool + 1); boots `"W W"`, `"X X"` (2 wool + 2, the ingredient as soles). Every shape differs from the others and from the cape's, so no two recipes share inputs. 84 recipes in all (fourteen elements x power, cape, chestplate, pants, boots, plus the Fire Sword, the Icicle Spear, the Wind Glaive, the Venom Dagger, the Thunder Hammer, the Tide Trident, the Boulder Axe, the Thorn Whip-Sword, the Sun Lance, the Shadow Scythe, the Magma Greatsword, the Amethyst Blade, the Rift Katana and the Soul Staff; earth, nature, light, shadow, lava, crystal, void and soul added 2026-12-21). Void shares cyan wool with Water and Soul shares light blue wool with Ice; the ingredient (ender eye vs kelp, soul torch vs ice) keeps the recipes apart (checked with a recipe clash script, 2026-12-21).

**Weapons** (added 2026-12-21): `fire_sword.json`, one column `"P"`, `"D"`, `"S"`: `elem:fire_power` / `minecraft:diamond` / `minecraft:stick` -> 1 `elem:fire_sword`, unlocks with Fire Power. A custom item as ingredient, as in Fish Weapons (`fishy:cod_sword`). No clash (recipe clash script, 2026-12-21). `ice_spear.json` the same with `elem:ice_power` -> 1 `elem:ice_spear`, unlocks with Ice Power; no clash (2026-12-21). `wind_glaive.json` the same with `elem:wind_power` -> 1 `elem:wind_glaive`, unlocks with Wind Power; no clash (recipe clash script, 2026-12-21). `poison_dagger.json` the same with `elem:poison_power` -> 1 `elem:poison_dagger`, unlocks with Poison Power; no clash (recipe clash script over every recipe in the repo, 2026-12-21). `lightning_hammer.json` the same with `elem:lightning_power` -> 1 `elem:lightning_hammer` (Thunder Hammer), unlocks with Lightning Power; no clash (recipe clash script over every add-on, 2026-12-21). `water_trident.json` the same with `elem:water_power` -> 1 `elem:water_trident`, unlocks with Water Power; no clash (recipe clash script over every add-on's recipes, 2026-12-21). `earth_axe.json` the same with `elem:earth_power` -> 1 `elem:earth_axe` (Boulder Axe), unlocks with Earth Power; no clash (recipe clash script over every add-on's recipes, 2026-12-21). `nature_sword.json` the same with `elem:nature_power` -> 1 `elem:nature_sword`, unlocks with Nature Power; no clash (recipe clash script over every add-on, 2026-12-21). `light_lance.json` the same with `elem:light_power` -> 1 `elem:light_lance`, unlocks with Light Power; no clash (2026-12-21: no other recipe uses Light Power with a diamond and a stick). `shadow_scythe.json` the same with `elem:shadow_power` -> 1 `elem:shadow_scythe`, unlocks with Shadow Power; no clash (throwaway clash check, 2026-12-21). `lava_greatsword.json` the same with `elem:lava_power` -> 1 `elem:lava_greatsword`, unlocks with Lava Power; no clash (recipe clash script, 2026-12-21). `crystal_blade.json` the same with `elem:crystal_power` -> 1 `elem:crystal_blade` (Amethyst Blade), unlocks with Crystal Power; no clash (recipe clash script, 2026-12-21). `void_katana.json` the same with `elem:void_power` -> 1 `elem:void_katana`, unlocks with Void Power; no clash (recipe clash script, 2026-12-21). `soul_staff.json` the same with `elem:soul_power` -> 1 `elem:soul_staff`, unlocks with Soul Power; no clash (recipe clash script, 2026-12-21).

Item ids checked in `vendor/bedrock-samples/metadata/vanilladata_modules/mojang-items.json`. A water bucket was avoided (unclear whether crafting gives the bucket back).

## Related

- `../items/`
