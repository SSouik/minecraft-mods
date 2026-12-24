# Cooper City Core

**Status:** works in game (2026-12-20). Was called Furniture until 2026-12-20; since 2026-12-21 every room is its own add-on.

Cooper City Core is the engine of Cooper City: it makes all the furniture work. You can sit on it, open it, switch it on, sleep in it and light it. It has no furniture of its own: that's in the room add-ons. **Always turn Core on together with the rooms you want** (Minecraft does it for you when you pick a room).

![All the furniture](furniture_preview.png)

## The rooms

| Add-on | What's in it |
|---|---|
| **Cooper City Kitchen** | Fridges, stoves, dishwashers, microwaves, kitchen cabinets with countertops, coffee machine, toaster, blender, dining tables and chairs, bar stools |
| **Cooper City Living Room** | TVs in four sizes, couches and arm chairs in 16 colours, coffee tables, lamps, lights, plants, trees, flowers, pillows and blankets, fireplaces and chimneys |
| **Cooper City Bathroom** | Toilets that flush, sinks, showers, bathtubs, bathroom cabinets, towels, a rubber duck and a spa corner |
| **Cooper City Bedroom** | Beds you can sleep in, bunk beds, nightstands, dressers, wardrobes and clothes racks |
| **Cooper City Game Room** | Gaming PCs, laptops and desks, consoles, arcade machines, phones and tablets, gaming chairs, headsets and controllers |
| **Cooper City Building** | Bricks, stairs, roofs, windows and front doors |
| **Cooper City Life** | Townspeople who walk around and say hello, and Cooper Coins They open the front doors too. |

Each room's README says what everything does and how to make it.

To stand up from a seat: **sneak**. To put a block next to furniture: **sneak and tap**.

## For grown-ups

Install: `npm run deploy` from the `Minecraft-Mods` folder, then turn on **Cooper City Core** and the room add-ons in a test world's behavior packs. Colours live at the top of `art/make-textures.mjs`; seat heights and chat messages at the top of `src/main.ts`. Details: `AGENTS.md`.
