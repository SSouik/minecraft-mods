# Fish Weapons

- Status: active
- Started: 2026-12-20
- Goal: slap mobs with fish! Five fish weapons with powers, made for the kids
- Minecraft: Bedrock 1.26.70 or newer, `@minecraft/server` 2.12.0

| Weapon | Power |
|---|---|
| Cod Sword | Knocks mobs back |
| Salmon Hammer | Launches mobs into the air |
| Pufferfish Mace | Poisons mobs |
| Tropical Dagger | Makes you fast |
| Swordfish Blade | Right-click to dash forward |

## Change the powers

Open `src/main.ts`. The numbers under "FISH POWERS!" control how strong each power is. Change one, then from the `Minecraft-Mods` folder run `npm run deploy -- Fish-Weapons` and type `/reload` in the game.

![The five weapons](weapons_preview.png)
