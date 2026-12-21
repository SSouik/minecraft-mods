# Elemental Powers

- Status: active (works in game, 2026-12-20)
- Goal: elemental super powers! First power: **fire**
- Minecraft: Bedrock 1.26.70 or newer, `@minecraft/server` 2.12.0

![preview](elemental_preview.png)

## Fire Power

Hold the **Fire Power** in your hand and:

| Do this | PC | iPad | What happens |
|---|---|---|---|
| Flame stream | Hold the right mouse button | Press and hold the screen | Fire pours out of your hand and sets mobs on fire |
| Fireball | Sneak (Shift) and right-click | Turn on sneak, then tap | A fireball flies and bursts into flames where it lands |
| Fly | Jump, then keep holding Space (add W to fly where you look) | Jump, then keep holding jump (push forward to fly where you look) | Flames shoot from your feet and you fly! Let go to float down gently |

- Flames get hot! After 6 seconds your hand overheats and needs 2 seconds to cool down. Watch the bar above your hotbar.
- While you hold the Fire Power you can't get burned, and you leave a trail of fire behind you when you move (it doesn't burn anything).
- It never hurts you, your friends or your pets, and it doesn't break blocks or set the world on fire.

**Craft it:** in a crafting table, blaze powder on the top, left and right, a fire charge in the middle and a gold ingot at the bottom. In Creative it's in the Equipment tab.

## Coming later

More elements: ice, water, lightning, earth, wind...

## Change the powers

Open `src/main.ts`. The numbers under "TUNABLES" control range, damage, overheating and the fireball. Change one, then from the `Minecraft-Mods` folder run `npm run deploy -- Elemental-Powers` and type `/reload` in the game.

## Change the picture

The icon is drawn by `art/make-textures.mjs`. Change a colour at the top, run `node Elemental-Powers/art/make-textures.mjs`, then deploy again.
