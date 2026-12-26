# Cooper-City-Life/packs/RP/animations

**What:** `townsperson.animation.json`: `animation.furn_townsperson.walk` (arms and legs swing with the distance walked) `.idle` (arms sway a little) and `.wave` (right arm up and waving; played while the entity property `furn:waving` is true, set by the goodbye), and `.kid` (head x 1.3 and a little skip while walking; played while `furn:kid` is true), and `.swing` (the right arm swings down once, half a second; not in the client entity's list: Core's `farmer.ts` plays it with `playAnimation` when a farmer picks or plants a crop; `npm test` checks the name). Written by hand; the head uses the game's `animation.common.look_at_target`.
**Why:** The people and money of Cooper City (2026-12-23), in their own add-on like every Cooper City part.

## Related

- `Cooper-City-Life/AGENTS.md`, and `Cooper-City-Core/AGENTS.md` ("Rooms")
