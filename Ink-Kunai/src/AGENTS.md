# Ink-Kunai/src

**What:** TypeScript for the kunai's ink powers. `main.ts` is the script entry; it compiles to `../build/main.js`, which deploy copies to `packs/BP/scripts/`.

## How to use

- Tunables are the constants at the top of `main.ts`.
- `world.afterEvents.projectileHitEntity` handles mob hits (splat, effects, nearby splash); `projectileHitBlock` handles block hits (splat, maybe drop the kunai, remove the stuck projectile).
- Build from the repo root: `npm run build -- Ink-Kunai`.

## Related

- `../packs/RP/particles/ink_splat.json`: the particle `inkk:ink_splat` spawned here
