# Aura RNG

- Status: active. Fire works in game (2026-12-20). Ice, Wind, Poison, Lightning and Water are built, not tested in game yet.
- Goal: elemental super powers! Six powers: **fire, ice, wind, poison, lightning and water**
- Minecraft: Bedrock 1.26.70 or newer, `@minecraft/server` 2.12.0

![preview](aura_preview.png)

## How to use a power

Hold a power in your hand (it looks like a little flame, snowflake, whirlwind, bubbles, lightning bolt or water drop) and:

| Do this | PC | iPad |
|---|---|---|
| Stream | Hold the right mouse button | Press and hold the screen |
| Special | Sneak (Shift) and right-click | Turn on sneak, then tap |
| Fly | Jump, then keep holding Space (add W to fly where you look) | Jump, then keep holding jump (push forward to fly where you look) |

- Let go of jump to float down gently: no fall damage.
- Streams get hot! After 6 seconds your hand overheats and needs 2 seconds to cool down. Watch the bar above your hotbar.
- Every power leaves a trail behind you when you move and sparkles in your hands. Trails are just for looks.
- Powers never hurt you, your friends or your pets, and they never break blocks or set the world on fire.

## The six powers

| Power | Stream | Special | While you hold it |
|---|---|---|---|
| **Fire** | Flames that set mobs on fire | Fireball that bursts into flames | You can't get burned |
| **Ice** | Frost breath that freezes mobs and makes them very slow (and puts out fires) | Ice ball: a frosty blast that makes mobs slow and weak | Snowflakes fall from your hands |
| **Wind** | A gust that blows mobs away | Wind ball: throws mobs up into the air and away | Little swirls of wind |
| **Poison** | A green toxic cloud that poisons mobs | Poison ball: a big green cloud, mobs get poisoned and dizzy | Poison can't hurt you |
| **Lightning** | A crackling electric zap (short range, strong) | Lightning strike! It hits wherever you look, up to 40 blocks away | Sparks jump from your hands |
| **Water** | A water jet that pushes mobs back and puts out fires (extra strong against blazes and magma cubes) | Water ball: a big splash | You can breathe under water |

## Craft them

In a crafting table. The first item goes on the top, left and right, the second in the middle, the third at the bottom:

| Power | Top, left, right | Middle | Bottom |
|---|---|---|---|
| Fire | Blaze powder | Fire charge | Gold ingot |
| Ice | Snowball | Packed ice | Gold ingot |
| Wind | Feather | Breeze rod | Gold ingot |
| Poison | Spider eye | Poisonous potato | Gold ingot |
| Lightning | Copper ingot | Lightning rod | Glowstone dust |
| Water | Kelp | Lapis lazuli | Gold ingot |

In Creative they're in the Equipment tab.

## Change the powers

Open `src/main.ts`. The numbers under "TUNABLES" control range, damage, overheating and every special, grouped per power. Change one, then from the `Minecraft-Mods` folder run `npm run deploy -- Aura-RNG` and type `/reload` in the game.

## Change the pictures

The icons are drawn by `art/make-textures.mjs`. Change a colour at the top, run `node Aura-RNG/art/make-textures.mjs`, then deploy again.
