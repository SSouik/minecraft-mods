# Minecraft-Mods/Cooper-City-Cars

**What:** Bedrock add-on with **cars to drive around Cooper City** (`furn:` entities): a family car in 8 colours, a police car with a siren and flashing lights, a fire truck, an ice cream truck that plays a jingle, and a school bus, plus the Car Key that picks a car up again. 5 entities, 13 items, 1 hidden block.
**Why:** The kids want to drive around the towns they build (iPad touch controls, and the PC). First part of "Cooper City Cars" in the bundle plan (`../AGENTS.md`); petrol pumps and roads come later.
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script drives the vehicles (`src/cars.ts`). The BP manifest depends on Core's BP, so turning this add-on on turns Core on.
**Changelog:** `CHANGELOG.md`; PRs add a change file in `../changes/` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** new 2026-12-24; GameTests pass (driving, steering, walls, steps, water, seats, the key, siren, headlights); **not yet seen in game** (see "Check in game").

## Facts

- No script of its own (no `src/`, no `tsconfig.json`). **Everything under `packs/` except the manifests and pack icons is generated** by `../Cooper-City-Core/art/make-cars.mjs`: never edit those files by hand.
- Deploys as `Cooper-City-Cars-BP` / `Cooper-City-Cars-RP`.
- BP header `b01fd870-52bb-4767-a397-2bcf57f213e4`; RP header `8fafa384-705d-43e4-ae01-4e6a42b75eeb`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats: entities and items 1.26.70, recipes 1.20.10, the block 1.26.60, geometry 1.12.0 (per-face UV). Creative group `furn:cars`.
- Pack icon: a sunny drive, the red family car with the ice cream truck behind it; `carsPackIcon()` in `../Cooper-City-Core/art/pack-icons.mjs`.
- Everything is generic: no real brands, logos or licensed tunes (the jingle is the traditional "Pop Goes the Weasel").

## Vehicles

Speeds, turning and horns are in `VEHICLES` in `../Cooper-City-Core/src/cars.ts`; models, seats, collision boxes and recipes in `VEHICLES` in `../Cooper-City-Core/art/make-cars.mjs`. The spawn item has the entity's id (family car: `furn:family_car_<colour>`).

| Entity | Seats | Top speed (blocks/s) | Model (long x wide x high, px) | Horn | Recipe (3 rows) |
|---|---|---|---|---|---|
| `furn:family_car` in `red`, `blue`, `green`, `yellow`, `white`, `black`, `pink`, `purple` (`minecraft:variant` 0-7) | 4 | 10, reverse 4 | 56 x 28 x 28 | beep beep | `IGI / IDI / BRB`: iron, glass pane, the colour's dye, black concrete, redstone |
| `furn:police_car` | 4 | 12, reverse 4 | 56 x 28 x 30 | switches the siren and the roof lights | `UGE / IWI / BRB`: blue dye, glass pane, red dye, iron, white dye |
| `furn:fire_truck` | 4 | 9, reverse 3 | 84 x 34 x 38 | deep, three blasts | `ILI / IEI / BRB`: ladder, red dye |
| `furn:ice_cream_truck` | 3 (the third at the serving window) | 7, reverse 3 | 64 x 34 x 56 with the cone | the jingle (honk again to stop it) | `ISI / IPI / BRB`: snowball, pink dye |
| `furn:school_bus` | 9 (driver + 4 rows of 2) | 8, reverse 3 | 104 x 36 x 40 | two low notes | `GGG / XYX / BRB`: 3 glass panes, 2 iron **blocks**, yellow dye |
| `furn:car_key` (item) | | | | honks when used while driving | iron ingot + gold nugget (shapeless) |

A player sprints at 5.6 blocks/s and a boat does 8.

## How it works

- **Driving** is all in Core's `src/cars.ts` (its header explains the choices): each tick, for every car with a driver, it reads the driver's movement input (forward / back = throttle, brake, reverse; left / right = steering wheel), turns the car and sets its velocity; the game's physics does gravity, collisions, stepping up one block and floating. Riders are carried by the engine. Only cars with a driver cost anything.
- **Getting in / out:** `minecraft:rideable`: tap (touch: the **Drive** button) to get in, sneak to get out. The first rider drives.
- **Horn:** the driver's **Jump** button (`world.afterEvents.playerButtonInput`), or using the Car Key while driving. Police: toggles the entity property `furn:siren`; the lights flash on the client from that property (no server cost, also when parked) and the two-note siren plays while someone drives. Ice cream truck: the jingle, note by note.
- **Car Key:** the entity's `minecraft:interact` fires `furn:pick_up` when someone holding the key taps it (touch: the **Pick Up** button); the script gives that player the spawn item (in the car's colour) and removes the car. Not while someone is inside. **Hitting** a car with the key picks it up too (so left-click works on PC); hitting it without the key shows the hint "Tap the car with a Car Key to pick it up" (`CAR_HIT_MESSAGE`), since nothing breaks a car.
- **Headlights:** at night a driven car carries the invisible light block `furn:car_light` with it (moved every 2 blocks). The block removes itself within a second when no occupied car is near, so a crash or reload can't leave lights behind.
- **Colours:** one entity for all family cars; the item places `furn:family_car<furn:blue>` and that spawn event sets `minecraft:variant`, which picks the texture.
- **Models:** blocky, 16 px per block, every cube face painted by the generator. Windows are holes, so riders show and can see out. Wheels turn with the distance driven and the front wheels steer (client animation, no script).
- **Collision** is a square box narrower than the model is long (Bedrock has no long boxes): 1.8 for the cars, 2.1 trucks, 2.2 bus. The script's bumper rays stop the nose and tail at walls; when climbing a step the nose dips into the block for a moment.

## Adding a vehicle

1. `../Cooper-City-Core/art/make-cars.mjs`: write a model function (copy `sedan` or `schoolBus`; read the model rules at the top: front = -z, every face is drawn mirrored, so anything lopsided is its own cube) and add a row to `VEHICLES`: name, model, wheel radius, collision box, seats (`[x, height, z]` in px, the first is the driver's; a rider's seat is 3.5 px above the height and the top of their head 23.5 px above it), recipe. Add its icon to `carIcon()`.
2. `node Cooper-City-Core/art/make-cars.mjs --preview <folder>` and look at the pictures.
3. `../Cooper-City-Core/src/cars.ts`: add its row to `VEHICLES` (speeds, acceleration, turning circle, half length and width of the model in blocks, horn). `npm test` fails until it has one.
4. `../gametest/src/cooper-city-cars.ts`: add it to `CARS` (seats, speeds), then `npm run gametest`.
5. Update the table above, `README.md`, and add a change file.

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Cars` (both: the cars need Core's script). Agents deploy only via the user's Terminal panel.
- Tests: `npm run gametest` (`cooper-city-cars:*`, listed in `../gametest/AGENTS.md`), `npm test` (`tools/test/cooper-city-cars.test.mjs`).
- Trying things without a driver: `/scriptevent furn:car_input <x> <y>` run by a player holds their stick (x: 1 = left, y: 1 = forward; `off` lets go), `/scriptevent furn:car_horn` honks. The GameTests drive this way.
- `/kill` doesn't remove a car (it takes no damage): use the Car Key (tap or hit the car with it; a hit without it shows a hint).

## Check in game

The GameTests run on a server with no screen, so these are unseen:

1. **Feel:** driving is smooth for the driver and for passengers (the server moves the car), also on the iPad as a guest of the PC.
2. **The car points where it drives**, also in reverse and when parked after a turn.
3. **Steering side:** stick left turns left (if mirrored: `STEER_SIGN` in `cars.ts`); the front wheels turn the same way (`STEER_ANGLE` in `make-cars.mjs`) and the wheels roll.
4. **Riders:** heads under the roof and visible through the windows, the driver on the left behind the wheel, nobody sunk into or floating above a seat (seat heights in `make-cars.mjs`).
5. **Looks:** windows are see-through from outside and from the driver's seat; headlights, tail lights and the lit police lamps glow (if they are missing or blotchy: `GLOW_ALPHA`, or the `glow` material); the police lamps flash in turn.
6. **Sounds:** the horns, the siren, the jingle's tune, the bump at a wall.
7. **Touch:** the **Drive** and **Pick Up** buttons show; the jump button is there while driving and honks; using the Car Key while driving honks; sneak gets out.
8. **Key:** tapping a car with the key picks it up and doesn't put you in it.
9. **Headlights:** the light follows without flicker and the iPad stays smooth.
10. **Placing:** which way a car faces when placed; the **Cars** group in the creative inventory.

## Related

- `../Cooper-City-Core/src/cars.ts` and `../Cooper-City-Core/src/AGENTS.md` — the driving script
- `../Cooper-City-Core/art/AGENTS.md` — `make-cars.mjs`
- `../gametest/AGENTS.md` — what the tests measured
- `../AGENTS.md` — "Cooper City bundle" plan, build and PR routine
