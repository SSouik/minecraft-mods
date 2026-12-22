# Souls-RNG/packs/BP/item_catalog

**What:** `crafting_item_catalog.json` (`minecraft:crafting_items_catalog`, `format_version` 1.26.50). Adds a collapsible **Capes** group (`elem:capes`, icon `elem:fire_cape`) to the creative inventory's Equipment tab holding the fourteen element capes (worn in the helmet slot since 2026-12-20), and three more groups for the armour (added 2026-12-20): **Souls Chestplates** (`elem:chestplates`), **Souls Pants** (`elem:pants`), **Souls Boots** (`elem:boots`), icon = the fire piece of each. **Souls Weapons** (`elem:weapons`, icon `elem:fire_sword`, added 2026-12-21, not yet tested in game): the element weapons, so far the Fire Sword, the Icicle Spear (`elem:ice_spear`, 2026-12-21) the Wind Glaive (`elem:wind_glaive`, 2026-12-21), the Venom Dagger (`elem:poison_dagger`, 2026-12-21), the Thunder Hammer (`elem:lightning_hammer`, 2026-12-21), the Tide Trident (`elem:water_trident`, 2026-12-21), the Boulder Axe (`elem:earth_axe`, 2026-12-21), the Thorn Whip-Sword (`elem:nature_sword`, 2026-12-21), the Sun Lance (`elem:light_lance`, 2026-12-21), the Shadow Scythe (`elem:shadow_scythe`, 2026-12-21), the Magma Greatsword (`elem:lava_greatsword`, 2026-12-21), the Amethyst Blade (`elem:crystal_blade`, 2026-12-21), the Rift Katana (`elem:void_katana`, 2026-12-21) and the Soul Staff (`elem:soul_staff`, 2026-12-21).
**Why:** The user asked on 2026-12-20 for the capes to have their own group instead of sitting with the chestplates.

## How to use

- New cape, armour piece or weapon: add its id to the group's `items` and set the item's `menu_category.group` to the group name.
- The Capes group works in game (2026-12-20); the armour groups were in the builds tested in game on 2026-12-21 with no problem reported, but not checked on their own. New pieces go at the end of each group (earth, nature, light, then shadow, lava, crystal, then void, then soul added 2026-12-21).
- Each group name is a lang key (`elem:capes`, `elem:chestplates`, `elem:pants`, `elem:boots`, `elem:weapons`) in `../../RP/texts/en_US.lang`. Icon must be one of our own items (a vanilla icon broke expanding: MCPE-189368).
- Same pattern as `Cooper-City/packs/BP/item_catalog/` (works in game).

## Related

- `../items/`, `../../../AGENTS.md`
