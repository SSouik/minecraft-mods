# Aura RNG

- Status: active. Fire works in game (2026-12-20). Ice, Wind, Poison, Lightning and Water work in game too (2026-12-20).
- New (2026-12-20): **six hooded capes**, one for each power.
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

## Capes

Every power has its own **hooded cape**: Fire Cape, Ice Cape, Wind Cape, Poison Cape, Lightning Cape and Water Cape. The hood goes over your head (your face still shows) and the cape hangs down your back and flaps behind you when you run, jump or fly.

- **Wear it:** put it in the chestplate slot of your inventory. It takes the place of a chestplate.
- **Looks:** Fire is red with flames, Ice is light blue with frost and a snowflake, Wind is white with grey gusts, Poison is green with bubbles and purple edges, Lightning is dark blue with a yellow bolt, Water is blue with waves.
- **Bonus:** wear the cape that matches the power in your hand (Fire Cape + Fire Power) and you fly a little faster and leave a thicker trail.
- It protects you a little (like a leather tunic) and lasts a very long time. Fix it on an anvil with its wool.

Craft a cape in a crafting table: wool in the top middle, the left and right of the middle row and the left and right of the bottom row (5 wool); the ingredient in the two middle squares below the top one (2):

| Cape | Wool | Ingredient |
|---|---|---|
| Fire | Red wool | Blaze powder |
| Ice | Light blue wool | Snowball |
| Wind | White wool | Feather |
| Poison | Green wool | Spider eye |
| Lightning | Blue wool | Copper ingot |
| Water | Cyan wool | Kelp |

In Creative they're in the Equipment tab, in their own **Capes** group.

## Change the powers

Open `src/main.ts`. The numbers under "TUNABLES" control range, damage, overheating and every special, grouped per power. Change one, then from the `Minecraft-Mods` folder run `npm run deploy -- Aura-RNG` and type `/reload` in the game.

## Change the pictures

The icons and the capes are drawn by `art/make-textures.mjs`. Change a colour at the top, run `node Aura-RNG/art/make-textures.mjs`, then deploy again.
