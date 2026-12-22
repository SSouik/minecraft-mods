# Cooper City Core

**Status:** works in game (2026-12-20). Was called Furniture until 2026-12-20.

Make your Minecraft house cosy! Cooper City Core gives you furniture you can place, sit on and switch on, and makes the other Cooper City add-ons work: always turn it on with them. The kitchen is in **Cooper City Kitchen**; more rooms will move to their own add-ons.

![All the furniture](furniture_preview.png)

## What's inside

| Furniture | What it does |
|---|---|


| **Bricks and roofs** | Fieldstone, red brick and white brick blocks that match the fireplaces, stairs in the same three, and roof blocks: a brick triangle with dark slate shingles on top. Place roof blocks in rows facing each other to make a pointed roof. |
| **Windows** | White vinyl, wooden and black metal windows in four sizes: a normal window, a tall one (2 blocks high), a wide sliding one (2 blocks wide) and a big picture window (2 x 2). Tap to open: the bottom half slides up, or the sliding one slides sideways. Picture windows don't open. |
| **Front doors** | Red, white and sage doors with panels, an oak door with a window, and a modern black door with a glass strip. They're 2 blocks tall; tap to swing them open into the house and walk through. |


To stand up from a seat: **sneak**. To put a block next to furniture: **sneak and tap**.

## How to make them (crafting table)


In the creative inventory everything with variants has its own group: TVs, Couches, Arm Chairs, Cabinets, Dining, Lights, Fridges, Showers, Sinks, Toilets, Bathtubs, Stoves and Cooktops, Dishwashers and Microwaves, Garbage Cans, Bar Stools, Small Appliances, Counter Decor, Kitchen Utensils, Bathroom Accessories, Towels and Mats, Plants, Spa, Gaming PCs, Game Consoles, Phones and Tablets, Gaming Accessories, Coffee Tables, Lamps, Indoor Trees, Flowers, Pillows and Blankets, Beds, Nightstands and Dressers, Wardrobes and Clothes Racks, Fireplaces, Bricks and Roofs, Windows, Front Doors, and five Kitchen Cabinets groups (one per countertop).
- **Bricks:** 4 cobblestone (or 4 bricks) + clay ball = 4 blocks; white = 4 red brick + white dye. Stairs = 3 blocks = 4 stairs; roof = 2 blocks + black dye = 4 roofs.
- **Windows:** 2 glass panes + white dye (vinyl), + 2 sticks (wood), or + an iron nugget and black dye (metal). Tall = 2 windows; sliding = 2 windows + a glass pane; picture = 4 windows.
- **Front doors:** an oak door + red, white or green dye; oak door + glass pane for the oak one; iron door + glass pane for the black one.

The full recipes are in `AGENTS.md`. Or find them all in the creative inventory (Items tab).

## For grown-ups

Install: `npm run deploy -- Cooper-City-Core` from the `Minecraft-Mods` folder, then turn on **Cooper City Core** (and the room add-ons) in a test world's behavior packs. Colours live at the top of `art/make-textures.mjs`; seat heights and chat messages at the top of `src/main.ts`.
