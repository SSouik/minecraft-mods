# Souls-RNG/packs/BP

**What:** Behavior pack. `manifest.json` (data + script module, `@minecraft/server` 2.12.0, depends on the RP), `pack_icon.png`, and:

| Folder | Holds |
|---|---|
| `items/` | 84 items: the Fire Sword (`elem:fire_sword`, 2026-12-21, gives Fire's powers), the Icicle Spear (`elem:ice_spear`, 2026-12-21, gives Ice's powers), the Wind Glaive (`elem:wind_glaive`, 2026-12-21, gives Wind's powers, a gust on hit), the Venom Dagger (`elem:poison_dagger`, 2026-12-21, gives Poison's powers, poisons on hit), the Thunder Hammer (`elem:lightning_hammer`, 2026-12-21, gives Lightning's powers, a thunder smack and now and then a lightning strike on hit), the Tide Trident (`elem:water_trident`, 2026-12-21, gives Water's powers, a wave smack on hit), the Boulder Axe (`elem:earth_axe`, 2026-12-21, gives Earth's powers, a ground slam on hit), the Thorn Whip-Sword (`elem:nature_sword`, 2026-12-21, gives Nature's powers, roots and heals on hit), the Sun Lance (`elem:light_lance`, 2026-12-21, gives Light's powers, a flash on hit), the Shadow Scythe (`elem:shadow_scythe`, 2026-12-21, gives Shadow's powers, blinds and weakens on hit), the Magma Greatsword (`elem:lava_greatsword`, 2026-12-21, gives Lava's powers, sets mobs on fire on hit), the Amethyst Blade (`elem:crystal_blade`, 2026-12-21, gives Crystal's powers, shards and Slowness on hit), the Rift Katana (`elem:void_katana`, 2026-12-21, gives Void's powers, warps mobs away on hit), the Soul Staff (`elem:soul_staff`, 2026-12-21, gives Soul's powers, drains health on hit),  fourteen power items (`elem:<element>_power`: fire, ice, wind, poison, lightning, water, earth, nature, light, shadow, lava, crystal, void, soul), fourteen capes (`elem:<element>_cape`, helmet slot) and fourteen each of `elem:<element>_chestplate`, `_pants`, `_boots` (armour added 2026-12-20; earth, nature, light, shadow, lava, crystal, void, soul 2026-12-21) |
| `entities/` | Power projectiles (`elem:fireball`, `ice_ball`, `wind_ball`, `poison_ball`, `nature_ball`, `shadow_orb`, `crystal_ball`, `light_ball`; lightning, water, earth, lava, void and soul have none), and `elem:thrown_trident` (the thrown Tide Trident, flown by script) |
| `item_catalog/` | Creative inventory groups **Capes** (`elem:capes`), **Souls Chestplates**, **Souls Pants**, **Souls Boots** |
| `blocks/` | Temporary blocks of the block effects (2026-12-21; always on since 2026-12-22): `elem:slime_puddle` (Poison), `elem:earth_pillar` (Earth), `elem:light_spot` (Light, invisible, gives light), `elem:magma_pool` (Lava), `elem:crystal_cage` (Crystal), `elem:warp_pad` (Void) |
| `loot_tables/` | `blocks/slime_puddle.json`, `earth_pillar.json`, `light_spot.json`, `magma_pool.json`, `crystal_cage.json`, `warp_pad.json`: empty, so they drop nothing |
| `recipes/` | 84 crafting recipes (fourteen powers, fourteen capes, fourteen each of chestplate, pants, boots, the Fire Sword, the Icicle Spear, the Wind Glaive, the Venom Dagger, the Thunder Hammer, the Tide Trident, the Boulder Axe, the Thorn Whip-Sword, the Sun Lance, the Shadow Scythe, the Magma Greatsword, the Amethyst Blade, the Rift Katana, the Soul Staff) |

`scripts/main.js` is added by deploy from `../../build/`.

## Related

- `../../src/` — the script
