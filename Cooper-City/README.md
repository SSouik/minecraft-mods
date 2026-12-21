# Cooper City

**Status:** works in game (2026-12-20). Was called Furniture until 2026-12-20.

Make your Minecraft house cosy! This add-on gives you furniture you can place, sit on and switch on, for the living room and the bathroom.

![All the furniture](furniture_preview.png)

## What's inside

| Furniture | What it does |
|---|---|
| **TV on a Stand** | Tap it to switch it on. A show with a pig comes on and the room lights up. |
| **Wall TV** | Hangs flat on the wall. Tap to switch on. |
| **Ceiling TV** | Hangs from the ceiling on a pole, like in a sports bar. Place it under a ceiling block. |

Every TV comes in four sizes: **Small** (1 block), **Medium** (2 wide, 1 high), **Large** (3 wide, 2 high) and **XL** (4 wide, 3 high). A big TV needs empty space where it goes: place it on the bottom middle block (a ceiling TV: the top middle block; with an even width, the left of the two middle blocks) and it grows to the right and up (down from the ceiling). Breaking any part removes the whole TV.
| **Couches** (16 colours) | Tap to sit down. Put couches next to each other and they join into one big sofa! Turn a corner to make an L-shaped sofa, or do both ends for a U: at the end of a row, put the next couches in front, facing inward. The end couch becomes a corner. |
| **Arm Chairs** (16 colours) | A big comfy chair. Tap to sit. |

Couches and arm chairs come in every wool colour: white, light grey, grey, black, brown, red, orange, yellow, lime, green, cyan, light blue, blue, purple, magenta and pink. In the creative inventory they're folded into two groups, **Couches** and **Arm Chairs**: tap a group to open it. Couches of different colours still join into one sofa.
| **Dining Table** | For dinner, or for putting your phone and PC on. |
| **Dining Chair** | Pull it up to the table and sit. |
| **Gaming PC** | Tap it: the game starts and the keyboard and case glow in rainbow colours. |
| **Game Console** | Tap it: the blue light turns on. Comes with a controller. |
| **iPad** and **iPhone** | Tap again and again: home screen, then a game, then funny pig videos, then off. They tell you in chat what's on. |

### Bathroom (new)

| Furniture | What it does |
|---|---|
| **Toilet** | Tap to sit. When you stand up, it flushes! |
| **Sink** | Tap to turn the tap on and off. Tap it holding an empty bucket to fill the bucket with water. |
| **Bathtub** | Tap to fill it with water, tap again to get in. Steam comes off the hot water. Get out and it drains. Put bathtubs side by side for a long bath. |
| **Shower** | Goes on the wall, one block above the floor. Tap to turn the water on. |
| **Shower Tray** | The floor of your shower, with a drain. |
| **Shower Glass** | See-through glass walls for the shower. |
| **Bathroom Cabinet** | Tap to open the doors: towels, toilet paper and shampoo inside. Comes in 8 finishes (see below). |
| **Wall Cabinet** | A cabinet that hangs on the wall above your floor cabinets. Tap to open the doors: two shelves of towels, bottles and toilet paper. Same 8 finishes, so they match. |
| **Mirror Cabinet** | Goes on the wall. Tap to open: toothbrushes and bottles inside. Same 8 finishes, so they match. |

Cabinet finishes: **white**, wood (**oak**, **walnut**, **birch**) and painted (**sage**, **blue**, **grey**, **charcoal**). Each cabinet comes in every finish, so a whole bathroom can match. In the creative inventory they're all in the **Cabinets** group.
| **Bathroom Window** | Frosted glass, so nobody can see in. Tap to open it. |

To stand up from a seat: **sneak**. To put a block next to furniture: **sneak and tap**.

## How to make them (crafting table)

- **TVs:** black concrete, a glass pane, redstone (+ an iron ingot for the stand). **Small Ceiling TV:** a small wall TV + an iron ingot. **Bigger TVs:** two smaller TVs of the same kind + redstone (Medium = Small + Small, Large = Medium + Small, XL = Large + Medium).

In the creative inventory all TVs are in the **TVs** group.
- **Couches:** six wool of one colour and two planks, makes 2.
- **Arm Chairs:** five wool of one colour and two planks.
- **Table and chairs:** planks and sticks.
- **Gaming PC:** black concrete, glass pane, iron, redstone and glowstone dust.
- **Game Console:** black concrete, redstone, stone buttons.
- **iPad:** iron, glass pane, redstone. **iPhone:** black concrete, glass pane, redstone in a column.
- **Toilet, sink, bathtub, shower tray:** white concrete, plus iron for the sink, bathtub and tray.
- **Shower:** iron ingots. **Shower Glass:** iron and glass panes, makes 3.
- **Bathroom Cabinet:** white concrete on top, planks below. **Wall Cabinet:** five planks in a cup shape (three on top, one on each side below). **Mirror Cabinet:** planks around a glass pane.
- **Other cabinet finishes:** put a white cabinet in the crafting grid with oak, dark oak (walnut) or birch planks, or with green (sage), blue, gray or black (charcoal) dye.
- **Bathroom Window:** white concrete and glass panes, makes 2.

The full recipes are in `AGENTS.md`. Or find them all in the creative inventory (Items tab).

## For grown-ups

Install: `npm run deploy -- Cooper-City` from the `Minecraft-Mods` folder, then turn on **Cooper City** in a test world's behavior packs. Colours live at the top of `art/make-textures.mjs`; seat heights and chat messages at the top of `src/main.ts`.
