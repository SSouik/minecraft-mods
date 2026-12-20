# Ninja Pack

- Status: active (built 2026-12-20, not tested in game yet)
- Goal: become a ninja! A ninja outfit, throwing kunai and katanas with four powers
- Minecraft: Bedrock 1.26.70 or newer, `@minecraft/server` 2.12.0

![preview](ninja_preview.png)

## The outfit

Craft it from black wool, like armor: Ninja Hood, Ninja Gi, Ninja Pants and Ninja Tabi.
Wear **all four** and you run faster and jump higher.

## The weapons

Kunai are throwing knives: right-click to throw. They often drop back when they hit a wall, so pick them up again.
Katanas are swords: hit a mob to use the power.

| Power | Kunai / Katana does | Craft with |
|---|---|---|
| Ink | Slows the mob down and blinds it | Ink sac |
| Poison | Poisons the mob | Spider eye |
| Fire | Sets the mob on fire | Blaze powder |
| Ice | Freezes the mob and puts out fire | Snowball |

Kunai: the power item on top of an iron ingot on top of a stick (makes 4).
Katana: two iron ingots in a diagonal line, a stick at the bottom left and the power item next to the stick.

## Change the powers

Open `src/main.ts`. The numbers under "NINJA TUNABLES" control how long each power lasts. Change one, then from the `Minecraft-Mods` folder run `npm run deploy -- Ninja-Pack` and type `/reload` in the game.

## Change the colours

The pictures are drawn by `art/make-textures.mjs`. Change a colour at the top, run `node Ninja-Pack/art/make-textures.mjs`, then deploy again.
