# Cooper-City-Cars/packs/BP

**What:** Behavior pack: the vehicle entities, their spawn items, recipes, the creative group and the headlight block. `manifest.json` depends on this add-on's RP and on Cooper City Core's BP.
**Why:** Cars for the Cooper City towns, in their own add-on like every room.

| Folder | What |
|---|---|
| `entities/` | One entity per vehicle (the family car is one entity for all 8 colours) |
| `items/`, `recipes/` | A spawn item and a recipe per vehicle and colour, and the Car Key |
| `item_catalog/` | The creative group `furn:cars` |
| `blocks/`, `loot_tables/` | `furn:car_light`, the invisible headlight block, and its empty loot table |

## Related

- `Cooper-City-Cars/AGENTS.md` (the vehicles, how to add one), `Cooper-City-Core/art/AGENTS.md` (`make-cars.mjs`)
