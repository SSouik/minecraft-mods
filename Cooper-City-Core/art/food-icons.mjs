// Inventory icons of Cooper City Food (16x16), used by make-textures.mjs, which writes them to
// Cooper-City-Food/packs/RP/textures/items/. Most are a pixel map: one string per row, one letter per
// pixel, "." = see-through; the letters are that icon's palette. The cookie and croissant are drawn
// from shapes. To change a food, edit its rows or its colours and re-run make-textures.mjs.

const STEAM = "#eef1f4";

const MAPS = {
  // Coffee: a takeaway cup, brown lid, kraft paper sleeve with a coffee bean
  takeaway_coffee: {
    pal: { t: STEAM, l: "#8a5f3a", L: "#6e472a", D: "#4a2e19", W: "#f7f4ee", w: "#d3ccbe", S: "#cf9a5e", s: "#a67440", h: "#e3b782", B: "#5b3a21" },
    rows: [
      "......t..t......",
      ".....t..t.......",
      "......t..t......",
      "....lLLLLLLD....",
      "...lLLLLLLLLD...",
      "...DDDDDDDDDD...",
      "...WWWWWWWWWw...",
      "...hSSSSSSSSs...",
      "...hSSSBBBSSs...",
      "....hSBhBBSs....",
      "....hSBBBSSs....",
      "....WWWWWWWw....",
      "....WWWWWWWw....",
      ".....WWWWWw.....",
      ".....wwwwww.....",
      "................",
    ],
  },
  // Hot Cocoa: a red mug, cocoa to the brim, three marshmallows on top
  hot_cocoa: {
    pal: { t: STEAM, M: "#ffffff", m: "#f0c4d0", C: "#6b3d1e", c: "#8a5530", R: "#d6312b", r: "#a3221d", h: "#f0655c", L: "#f58d85" },
    rows: [
      ".......t........",
      "......t.........",
      ".......t........",
      "....MM...MM.....",
      "...hMMmhhMMm....",
      "..hCmmcMMCCh....",
      "..RhCCCMmCchr...",
      "..RRhhhmmhRrRR..",
      "..RLRRRRRRRr..R.",
      "..RLRRRRRRRr..R.",
      "..RLRRRRRRRr..R.",
      "..RRRRRRRRRrRR..",
      "..RRRRRRRRRr....",
      "...RRRRRRRr.....",
      "...rrrrrrrr.....",
      "................",
    ],
  },
  // Latte: a blue cup on a saucer, seen a little from above, a milk heart on the coffee
  latte: {
    pal: { W: "#7cc0e0", w: "#4f93b8", H: "#b3e0f4", L: "#b9773f", l: "#99602f", F: "#fff6e6", S: "#f2ede2", s: "#c4bcac" },
    rows: [
      "................",
      ".....HHHHHH.....",
      "...HHllllllHH...",
      "..HlLFFLLFFLlH..",
      "..HLFFFFFFFFLH..",
      "..HLLFFFFFFLLH..",
      "..HLLLFFFFLLLH..",
      "..WHLLLFFLLLHW..",
      "..WWHHLLLLHHWWww",
      "..WWWWHHHHWWWW.w",
      "...WWWWWWWWWWww.",
      "...wWWWWWWWWw...",
      "....wwwwwwww....",
      ".SSSSSSSSSSSSSS.",
      "...ssssssssss...",
      "................",
    ],
  },
  // Blueberry Muffin: a golden top with blueberries, in a pleated paper case
  blueberry_muffin: {
    pal: { T: "#e0a252", H: "#f0c078", t: "#b97a34", B: "#3b4fa8", b: "#7d94ea", P: "#f4f6fb", p: "#9fc3e8", q: "#7a9cc4" },
    rows: [
      "................",
      ".....HHHHHH.....",
      "...HHHTBbTTTT...",
      "..HHTTTBBTTTTT..",
      ".HHTTTTTTTTBbTt.",
      ".HTBbTTTTTTBBTt.",
      ".TTBBTTTBbTTTTt.",
      ".TTTTTTTBBTTTtt.",
      ".tTTTTTTTTTTttt.",
      "..PpPpPpPpPpPp..",
      "..PpPpPpPpPpPp..",
      "...pPpPpPpPpP...",
      "...pPpPpPpPpP...",
      "....PpPpPpPp....",
      "....qqqqqqqq....",
      "................",
    ],
  },
  // Bread Loaf: a crusty loaf with three score marks
  bread_loaf: {
    pal: { c: "#a8672a", C: "#c98a3c", H: "#e0a856", S: "#f6e2ae", s: "#e6c888", d: "#8a5220" },
    rows: [
      "................",
      "................",
      "................",
      "....cCCCCCCc....",
      "..cCHHHHHHHHCc..",
      ".cHHHSSHHSSHHSc.",
      ".CHHSSsHSSsHSSC.",
      ".CHSSsHSSsHSSsC.",
      ".CCSsCCSsCCSsCC.",
      ".CCCCCCCCCCCCCC.",
      ".CCCCCCCCCCCCCd.",
      ".dCCCCCCCCCCCdd.",
      "..dddddddddddd..",
      "................",
      "................",
      "................",
    ],
  },
  // Red Apple: shiny, with a stem and a leaf
  red_apple: {
    pal: { R: "#d6272b", r: "#a31a22", H: "#ffffff", h: "#f2767a", s: "#6e472a", G: "#4caf3c", g: "#34862c", d: "#7d1219" },
    rows: [
      ".........sGG....",
      "........s.GGg...",
      "...hhRR.sRRRg...",
      "..hRRRRRdRRRRr..",
      ".hRHHRRRRRRRRRr.",
      ".RHHhRRRRRRRRRr.",
      ".RHhRRRRRRRRRRr.",
      ".RRRRRRRRRRRRRr.",
      ".RRRRRRRRRRRRrr.",
      ".RRRRRRRRRRRRrr.",
      "..RRRRRRRRRRrr..",
      "..RRRRRRRRRrrr..",
      "...RRRRRRRrrr...",
      "....rRRrrRrr....",
      ".....rr..rr.....",
      "................",
    ],
  },
  // Banana: curved, a brown tip at each end
  banana: {
    pal: { Y: "#f8d030", H: "#fff0a0", y: "#d9a514", b: "#6e472a", g: "#a8b83c" },
    rows: [
      "................",
      ".............b..",
      "............gb..",
      "...........YYy..",
      "..........YYYy..",
      ".........YHYYy..",
      "........YHYYYy..",
      ".......YHYYYy...",
      "......YHYYYYy...",
      "....YYHYYYYy....",
      "..YYHHYYYYyy....",
      ".bYYYYYYYyy.....",
      ".bYYYYYyyy......",
      "..yyyyy.........",
      "................",
      "................",
    ],
  },
  // Cheese Wedge: a yellow wedge with holes
  cheese_wedge: {
    pal: { T: "#ffe680", t: "#f8d45a", Y: "#f6bd2c", h: "#cf8f16", H: "#fbd462", O: "#c98414" },
    rows: [
      "................",
      "................",
      "...........TTT..",
      "........TTTTTTO.",
      ".....TTTTTTTTTO.",
      "..TTTTTTTTTTttO.",
      ".tttttttttttttO.",
      ".YYYYYYYYYYYYYO.",
      ".YYhhYYYYYYhYYO.",
      ".YYhhYYYYYYYYYO.",
      ".YYYYYYhhYYYYYO.",
      ".YhYYYYhhYYhhYO.",
      ".YYYYYYYYYYhhYO.",
      ".OOOOOOOOOOOOOO.",
      "................",
      "................",
    ],
  },
  // Milk Carton: white with a gable top, blue bands and a blue drop
  milk_carton: {
    pal: { W: "#ffffff", w: "#dfe6ee", g: "#b9c6d6", B: "#3f7fd0", b: "#2b5fa8", L: "#8fc0f5", k: "#93a3b8" },
    rows: [
      ".....WWWWWW.....",
      ".....kkkkkkk....",
      "....WWWWWWWWg...",
      "...WWWWWWWWWgg..",
      "...BBBBBBBBbb...",
      "...BBBBBBBBbb...",
      "...WWWWWWWWgg...",
      "...WWWBBWWWgg...",
      "...WWBLBBWWgg...",
      "...WWBLBBWWgg...",
      "...WWWBBWWWgg...",
      "...WWWWWWWWgg...",
      "...BBBBBBBBbb...",
      "...BBBBBBBBbb...",
      "...kkkkkkkkkk...",
      "................",
    ],
  },
};

// tools: { image, px, shade } from make-textures.mjs. Returns { id: 16x16 image }.
export function foodIcons({ image, px, shade }) {
  const out = {};
  for (const [id, { pal, rows }] of Object.entries(MAPS)) {
    if (rows.length !== 16 || rows.some((r) => r.length !== 16)) throw new Error(`food icon ${id}: needs 16 rows of 16`);
    const g = image(16, 16);
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === ".") return;
      if (!pal[ch]) throw new Error(`food icon ${id}: no colour "${ch}"`);
      px(g, x, y, pal[ch]);
    }));
    out[id] = g;
  }

  // Chocolate Chip Cookie: a round cookie with a bite out of it
  const cookie = image(16, 16), DOUGH = "#dba55c", CHIP = "#4a2a14";
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const r = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if (r > 7 || Math.hypot(x + 0.5 - 13.5, y + 0.5 - 2.5) < 3.2) continue; // the bite
      const lit = (8 - x) + (8 - y); // light from the top left
      px(cookie, x, y, r > 6 ? shade(DOUGH, lit > 0 ? -0.12 : -0.3) : shade(DOUGH, lit > 5 ? 0.18 : lit < -6 ? -0.12 : 0));
    }
  for (const [x, y, w] of [[4, 4, 2], [8, 3, 1], [3, 8, 1], [6, 7, 2], [11, 7, 2], [5, 11, 2], [9, 11, 1], [12, 10, 1]]) {
    for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) px(cookie, x + i, y + j, CHIP);
    px(cookie, x, y, shade(CHIP, 0.25));
  }
  out.chocolate_chip_cookie = cookie;

  // Croissant: a golden crescent, horns down, with the rolled layers as darker lines
  const cro = image(16, 16), GOLD = "#e0a04a";
  const inE = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
  const body = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && inE(x, y, 8, 8.2, 7.9, 6.2) && !inE(x, y, 8, 14.2, 4.6, 5.2);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (!body(x, y)) continue;
      const a = Math.atan2(13.5 - (y + 0.5), x + 0.5 - 8) / Math.PI; // 0 (right) .. 1 (left) round the hollow
      const band = a * 5.2 + 0.4, f = band - Math.floor(band);
      let c = f < 0.2 ? shade(GOLD, -0.3) : f > 0.55 ? shade(GOLD, 0.22) : GOLD;
      if (!body(x, y - 1)) c = shade(c, 0.15);
      if (!body(x, y + 1)) c = shade(GOLD, -0.38);
      px(cro, x, y, c);
    }
  out.croissant = cro;
  return out;
}

// Order in the creative group and on the review sheet: coffee shop, then grocery.
export const FOOD_ORDER = ["takeaway_coffee", "hot_cocoa", "latte", "blueberry_muffin", "chocolate_chip_cookie", "croissant", "bread_loaf", "red_apple", "banana", "cheese_wedge", "milk_carton"];
