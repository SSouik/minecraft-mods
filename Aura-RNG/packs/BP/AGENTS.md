# Aura-RNG/packs/BP

**What:** Behavior pack. `manifest.json` (data + script module, `@minecraft/server` 2.12.0, depends on the RP), `pack_icon.png`, and:

| Folder | Holds |
|---|---|
| `items/` | Six power items (`elem:<element>_power`: fire, ice, wind, poison, lightning, water) and six capes (`elem:<element>_cape`, added 2026-12-20) |
| `entities/` | Power projectiles (`elem:fireball`, `ice_ball`, `wind_ball`, `poison_ball`, `water_ball`; lightning has none) |
| `item_catalog/` | Creative inventory group **Capes** (`elem:capes`) for the six capes |
| `recipes/` | Twelve crafting recipes (six powers, six capes) |

`scripts/main.js` is added by deploy from `../../build/`.

## Related

- `../../src/` — the script
