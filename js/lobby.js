/* ============================================================
   EAGLERCRAFT NEXUS: the lobby of the server played most, in 3D behind the player on Home.
   js/lobby-save.js saves the blocks while playing; this draws them in #hsLobby. js/home.js stands the player in it, so the
   camera is the one home.js gives: the view is what a player sees on joining, from a few blocks behind them.
   The textures are Nexus's own: every one is made here, in code (TEX), and BLOCK says which ones a block id uses and what
   shape it has. A block that isn't listed is drawn as stone.
   It's drawn once, and again only when something moves (the pointer, Play, the window's size).
   ============================================================ */
(function () {
  const CACHE = "nexus-lobbies-v1", TIME = "nexus.servertime", $ = s => document.querySelector(s);

  /* ---------- textures: 16 x 16, name -> pixels. A name is "pattern" or "pattern:colour:colour" ---------- */
  const hex = c => { const n = parseInt(c, 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const mul = (c, f) => [c[0] * f, c[1] * f, c[2] * f], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  function rng(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
  /* each gives (x, y, r, a, b) -> [r, g, b, alpha 0..1 (1 if left out)]; y 0 is the top, r is random, v a soft blotch -1..1 */
  const noisy = (c, r, k) => mul(c, 1 + (r() - .5) * k);
  const TEX = {
    noise: (x, y, r, a, b, v) => mul(noisy(a, r, .16), 1 + v * .07),
    rough: (x, y, r, a, b, v) => mul(mix(a, b || mul(a, .72), v > .25 ? .8 : 0), .92 + r() * .16),
    flat: (x, y, r, a) => noisy(a, r, .05),
    wool: (x, y, r, a) => mul(a, .93 + ((x + (y >> 1)) % 4 === 0 ? -.05 : .04) + r() * .07),
    planks: (x, y, r, a) => { const row = y >> 2, line = (y & 3) === 3, seam = x === (row * 7 + 3) % 16; return mul(a, (line ? .66 : seam ? .74 : .97 + (row % 2) * .05) + (r() - .5) * .09); },
    bricks: (x, y, r, a, b) => (y & 3) === 3 || ((x + (y >> 2 & 1) * 4) & 7) === 7 ? noisy(b, r, .1) : mul(a, .92 + r() * .18),
    blocks: (x, y, r, a, b, v) => { const q = (x + (y >> 3) * 8) & 15, e = y & 7; return e === 7 || q === 15 ? mul(a, .6) : e === 0 || q === 0 ? mul(a, 1.14) : mul(noisy(a, r, .12), 1 + v * .05); },
    mossy: (x, y, r, a, b, v) => { const c = TEX.blocks(x, y, r, a, b, v); return v > .18 ? mix(c, noisy([88, 116, 54], r, .3), .75) : c; },
    cracked: (x, y, r, a, b, v) => { const c = TEX.blocks(x, y, r, a, b, v); return Math.abs(v) < .05 && y > 2 ? mul(c, .6) : c; },
    cobble: (x, y, r, a, b, v) => { const q = (x + (y >> 2) % 3 * 3) % 6, e = y & 3; return q === 5 || e === 3 ? mul(a, .62 + r() * .1) : mul(a, .9 + (q < 2 ? .14 : 0) + v * .1 + r() * .08); },
    chisel: (x, y, r, a) => { const d = Math.min(x, y, 15 - x, 15 - y); return mul(a, (d === 1 || d === 5 ? .76 : d === 2 || d === 6 ? 1.07 : .97) + (r() - .5) * .06); },
    metal: (x, y, r, a) => mul(a, (y === 0 || x === 0 ? 1.18 : y === 15 || x === 15 ? .74 : .97 + ((x + y) % 7 === 0 ? .08 : 0)) + (r() - .5) * .04),
    pillar: (x, y, r, a) => mul(a, (x % 4 === 3 ? .84 : x % 4 === 0 ? 1.04 : .98) + (r() - .5) * .04),
    bark: (x, y, r, a, b) => { const s = (x * 5 + (y >> 3) * 2) % 7; return b && s === 2 && r() < .55 ? noisy(b, r, .2) : mul(a, (s < 2 ? .74 : s > 4 ? 1.1 : .95) + (r() - .5) * .14); },
    rings: (x, y, r, a, b) => { const d = Math.min(x, y, 15 - x, 15 - y); return d === 0 ? noisy(b, r, .15) : mul(a, (d % 2 ? .86 : 1.03) + (r() - .5) * .08); },
    leaves: (x, y, r, a, b, v) => { const q = r(); return [...mul(a, .62 + r() * .5 + v * .12), q < .2 ? 0 : 1]; },
    dirt: (x, y, r, a, b, v) => { const q = r(); return mul(a, q < .12 ? .74 : q > .9 ? 1.2 : .95 + v * .1 + r() * .1); },
    topped: (x, y, r, a, b, v) => { const n = 2 + ((x * 7 + 3) % 5 > 2 ? 1 : 0) + (x % 6 === 1 ? 1 : 0); return y <= n ? noisy(a, r, .2) : TEX.dirt(x, y, r, b, 0, v); },
    ore: (x, y, r, a, b) => { const spot = ((x * 3 + y * 5) % 13 < 3 && (x + y * 2) % 9 > 3); return spot ? mul(a, .85 + r() * .35) : noisy(b || [125, 125, 125], r, .14); },
    tiles: (x, y, r, a) => { const q = x & 7, e = y & 7; return q === 7 || e === 7 ? mul(a, .62) : q === 0 || e === 0 ? mul(a, 1.12) : noisy(a, r, .08); },
    glazed: (x, y, r, a, b) => { const q = Math.min(x, 15 - x), e = Math.min(y, 15 - y), d = Math.abs(q - e); return d === 0 ? [236, 232, 220] : (q + e) % 7 < 3 ? noisy(b, r, .08) : mul(a, d % 4 === 2 ? 1.25 : .95); },
    glow: (x, y, r, a, b, v) => mix(mul(a, .72), b, Math.max(0, Math.min(1, .5 + v * .8 + (r() - .5) * .4))),
    lamp: (x, y, r, a, b) => { const d = Math.min(x, y, 15 - x, 15 - y); return d === 0 ? mul(b, .7) : mix(a, b, (x & 3) === 3 || (y & 3) === 3 ? .4 : r() * .12); },
    glass: (x, y, r, a) => { const d = Math.min(x, y, 15 - x, 15 - y); return [...a, d === 0 ? 1 : (x + y === 8 || x + y === 9) && x > 1 && y > 1 ? .9 : 0]; },
    stained: (x, y, r, a) => [...a, Math.min(x, y, 15 - x, 15 - y) === 0 ? .8 : .46],
    water: (x, y, r, a, b, v) => [...mul(a, 1 + v * .16 + (r() - .5) * .06), .72],
    lava: (x, y, r, a, b, v) => mix(a, b, Math.max(0, Math.min(1, .45 + v + (r() - .5) * .2))),
    books: (x, y, r, a) => { const e = y & 7; if (e === 0 || e === 7) return noisy(a, r, .1); const k = (x * 5 + (y >> 3) * 3) >> 2; return x % 3 === 2 ? [60, 42, 26] : noisy([[150, 50, 44], [56, 92, 140], [86, 120, 62], [170, 140, 82], [110, 70, 130]][k % 5], r, .2); },
    table: (x, y, r, a) => { const d = Math.min(x, y, 15 - x, 15 - y); return d < 2 ? noisy(mul(a, .55), r, .1) : x % 4 === 1 || y % 4 === 1 ? mul(a, .7) : noisy(a, r, .1); },
    tools: (x, y, r, a) => y < 3 ? noisy(mul(a, .6), r, .1) : (x > 3 && x < 6 && y > 4 && y < 12) || (x > 9 && x < 13 && y > 4 && y < 7) ? [150, 150, 154] : TEX.planks(x, y, r, a),
    oven: (x, y, r, a) => x > 2 && x < 13 && y > 7 && y < 14 ? mul([40, 38, 38], .8 + r() * .4) : x > 3 && x < 12 && y > 1 && y < 5 ? mul(a, .6) : noisy(a, r, .12),
    chest: (x, y, r, a) => x === 0 || x === 15 || y === 0 || y === 15 || y === 5 ? mul(a, .45) : x > 6 && x < 9 && y > 3 && y < 8 ? [205, 205, 205] : noisy(a, r, .12),
    face: (x, y, r, a, b) => (y > 3 && y < 8 && (x > 2 && x < 6 && x - 2 >= 7 - y || x > 9 && x < 13 && 13 - x >= 7 - y)) || (y > 9 && y < 13 && x > 2 && x < 13 && !((x & 3) === 1 && y === 10)) ? b : TEX.pillar(x, y, r, a),
    melon: (x, y, r, a, b, v) => mix(a, b, (x & 3) < 2 ? .7 + v * .3 : .1),
    blades: (x, y, r, a) => { const top = [9, 4, 11, 2, 7, 5, 12, 3, 8, 1, 6, 10, 4, 7, 3, 11][x]; return [...mul(a, .7 + (15 - y) / 30 + r() * .12), y >= top && (x * 7 + 1) % 3 ? 1 : 0]; },
    flower: (x, y, r, a, b) => { const d = Math.hypot(x - 7.5, y - 5); return d < 1.3 ? [...b, 1] : d < 3.4 ? [...noisy(a, r, .2), 1] : (x === 7 && y > 7) || (y === 11 && x > 7 && x < 10) || (y === 12 && x > 4 && x < 7) ? [64, 128, 44, 1] : [...a, 0]; },
    shroom: (x, y, r, a, b) => y > 6 && y < 11 && x > 3 && x < 12 && !(y === 7 && (x === 4 || x === 11)) ? [...noisy(a, r, .15), 1] : y > 10 && x > 6 && x < 9 ? [220, 210, 190, 1] : [...a, 0],
    web: (x, y, r, a) => [...a, x === y || x + y === 15 || Math.round(Math.hypot(x - 7.5, y - 7.5)) % 4 === 3 ? 1 : 0],
    ladder: (x, y, r, a) => [...noisy(a, r, .15), x === 2 || x === 3 || x === 12 || x === 13 || (y & 3) === 1 ? 1 : 0],
    vine: (x, y, r, a) => [...mul(a, .7 + r() * .4), r() < .62 ? 1 : 0],
    rail: (x, y, r, a, b) => x === 2 || x === 13 ? [...a, 1] : (y & 3) === 1 && x > 0 && x < 15 ? [...noisy(b, r, .15), 1] : [...b, 0],
    bars: (x, y, r, a) => [...noisy(a, r, .15), (x & 3) === 1 || y === 1 || y === 14 ? 1 : 0],
    door: (x, y, r, a) => x === 0 || x === 15 || y === 0 || y === 15 || x === 7 || x === 8 || y === 7 ? mul(a, .72) : noisy(a, r, .08),
    torch: (x, y, r, a, b) => y < 4 ? b : noisy(a, r, .2),
    portal: (x, y, r, a, b, v) => [...mix(a, b, .5 + v * .5), .78],
    stars: (x, y, r) => r() < .07 ? [120, 190, 170] : [10, 16, 24]
  };
  const names = [], index = new Map();
  const tex = n => { let i = index.get(n); if (i === undefined) { i = names.length; names.push(n); index.set(n, i); } return i; };
  function pixels(name) {
    const [p, a, b] = name.split(":"), r = rng(name), out = new Uint8Array(1024), A = a && hex(a), B = b && hex(b);
    /* the soft blotches: a few random values, smoothed, that go round the edges */
    const g = Array.from({length: 16}, () => r() * 2 - 1), at = (x, y) => g[(y & 3) << 2 | x & 3];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const gx = x >> 2, gy = y >> 2, fx = (x & 3) / 4, fy = (y & 3) / 4;
      const v = (at(gx, gy) * (1 - fx) + at(gx + 1, gy) * fx) * (1 - fy) + (at(gx, gy + 1) * (1 - fx) + at(gx + 1, gy + 1) * fx) * fy;
      const c = TEX[p](x, y, r, A, B, v), o = (y * 16 + x) * 4;
      for (let i = 0; i < 3; i++) out[o + i] = Math.max(0, Math.min(255, c[i]));
      out[o + 3] = c[3] === undefined ? 255 : c[3] * 255;
    }
    return out;
  }

  /* ---------- blocks: make(id, data) for 1.12 and older, named(name, its properties) for newer ones -> {t: [top, bottom, side], box: shapes in sixteenths, or "x" (two crossed planes)} ----------
     see: light goes through, so the blocks behind are drawn. mix: see-through colours, drawn last. glow: bright on its own. */
  const DYE = "e4e4e4 dd8040 b551bf 6c8ad0 b6a828 42ae38 d18599 434343 9ea4a4 2f6f8a 7f3eb6 2f3a8e 50331f 37481b 983430 1b1717".split(" ");
  const CLAY = "d2b2a1 a25426 96586d 716c8a ba8523 687535 a24e4e 3a2a24 876b62 575b5b 764656 4a3b5b 4d3323 4c532a 8f3d2f 251710".split(" ");
  const FLAT = "cfd5d6 e06101 a9309f 2489c7 f1af15 5ea919 d6658f 373a3e 7d7d73 157788 64209c 2d2f8f 603c20 495b24 8e2121 080a0f".split(" "); /* concrete */
  const WOOD = "a08250 735431 c4b47b a07351 a85a32 42291a".split(" "), BARK = ["685233:3f321f", "3a2510", "d9d9d5:2c2c2c", "554319:2e240f", "686159:4a453f", "33281a"];
  const LEAF = ["4c8f2e", "3e6a3e", "648f44", "3c9a1c", "6a9c30", "3c7a22"], FLOWER = ["d8262c:3a1010", "2aa6e4:e8f8ff", "b06be0:f0d860", "eef0f4:f0d840", "d83a24:f0d840", "e27a22:303030", "f2f2f2:e8e0c0", "efb6d2:e8e0c0", "f6f6f6:f2d02c"];
  const BOX = [0, 0, 0, 16, 16, 16], turn = (b, n) => { for (; n > 0; n--) b = [16 - b[5], b[1], b[0], 16 - b[2], b[4], b[3]]; return b; };
  const all = t => [t, t, t], lid = (top, side, bottom) => [top, bottom || top, side];
  const SLAB = [lid("flat:a6a6a6", "blocks:a0a0a0"), all("rough:dcd1a0"), all("planks:" + WOOD[0]), all("cobble:868686"), all("bricks:9c5845:a89c92"), all("blocks:7c7c7c"), all("bricks:2f181c:1c0d10"), all("flat:ece8e0")];
  const STAIR = {53: all("planks:" + WOOD[0]), 67: all("cobble:868686"), 108: all("bricks:9c5845:a89c92"), 109: all("blocks:7c7c7c"), 114: all("bricks:2f181c:1c0d10"), 128: all("rough:dcd1a0"), 134: all("planks:" + WOOD[1]), 135: all("planks:" + WOOD[2]), 136: all("planks:" + WOOD[3]), 156: all("flat:ece8e0"), 163: all("planks:" + WOOD[4]), 164: all("planks:" + WOOD[5]), 180: all("rough:a7561f"), 203: all("tiles:a97da9")};
  const FENCE = {85: 0, 188: 1, 189: 2, 190: 3, 191: 5, 192: 4}, GATE = {107: 0, 183: 1, 184: 2, 185: 3, 186: 5, 187: 4}, DOOR = {64: WOOD[0], 71: "d2d2d2", 193: WOOD[1], 194: WOOD[2], 195: WOOD[3], 196: WOOD[4], 197: WOOD[5]};
  const CUBE = { /* plain blocks: one texture, or [top, side, bottom] */
    2: ["noise:62a045", "topped:62a045:866043", "dirt:866043"], 4: "cobble:868686", 7: "rough:6a6a6a:303030", 13: "rough:857f7c:a08f86", 14: "ore:f4e04e", 15: "ore:d8af93", 16: "ore:2c2c2c", 21: "ore:2450b8", 22: "metal:2a4fa8",
    23: "oven:868686", 25: "planks:6e4a34", 30: "web:eeeeee", 41: "metal:f8e03c", 42: "metal:e0e0e0", 45: "bricks:9c5845:a89c92", 46: ["flat:b8684a", "blocks:d0402c"], 47: ["planks:" + WOOD[0], "books:" + WOOD[0]], 48: "mossy:868686", 49: "rough:17111f:2c2040",
    56: "ore:62e8e4", 57: "metal:68dcd6", 58: ["table:" + WOOD[0], "tools:" + WOOD[0], "planks:" + WOOD[0]], 61: ["noise:8a8a8a", "oven:8a8a8a"], 62: ["noise:8a8a8a", "oven:8a8a8a"], 73: "ore:e02020", 74: "ore:ff3030", 79: "stained:9cc0fa", 80: "flat:f2fafa", 82: "noise:a0a6b2",
    84: ["table:7a4a34", "planks:7a4a34"], 86: ["pillar:d08018", "face:d08018:4a2a08"], 87: "rough:6f3634:4a1f1e", 88: "rough:54402f:3a2a20", 91: ["pillar:d08018", "face:d08018:fff070"], 103: ["melon:6c8f1e:93a028", "melon:5a8a1e:98a82c"], 110: ["rough:70626a:8a7a80", "topped:70626a:866043", "dirt:866043"],
    112: "bricks:2f181c:1c0d10", 121: "rough:dee0a4:c8cc88", 129: "ore:20d860", 133: "metal:3cd868", 137: "chisel:b88a5c", 152: "metal:b82010", 153: "rough:7a4440:e0d0c8", 158: "oven:868686", 165: "stained:78c860", 169: "lamp:dcf0ea:a8ccc4", 170: ["rings:c0a020:a88a14", "pillar:c0a020"], 172: "noise:965c42", 173: "rough:161616:262626", 174: "flat:a6c4f4",
    200: "chisel:8a6a8a", 201: "tiles:a97da9", 206: "blocks:dbe0a2", 210: "chisel:8064c0", 211: "chisel:80a890", 212: "stained:9cc0fa", 214: "rough:730302:5a0606", 215: "bricks:460709:2a0406"};
  let table = null, said = 47;
  const memo = new Map();
  function what(v) { let w = memo.get(v); if (w === undefined) memo.set(v, w = table ? modern(v) : make(v >> 4, v & 15)); return w; }
  /* the names of a version's blocks: [the number of its first state, name, [property, its values]...] */
  async function words(p) {
    if (p === said) return;
    let t = null;
    if (p >= 393) {
      const list = await fetch("data/lobby/" + (p === 779 ? 778 : p) + ".json").then(r => { if (!r.ok) throw new Error("no blocks for " + p); return r.json(); });
      if (!window.NLobbyNames) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "js/lobby-names.js?v=1"; s.onload = ok; s.onerror = no; document.head.append(s); });
      let at = 0;
      t = {named: NLobbyNames({R, make, turn, DYE, CLAY, WOOD, BARK, LEAF}), list: list.map(b => { const [name, ...props] = b.split("|"), q = props.map(x => { const [k, v] = x.split("="); return [k, v.split(",")]; }), from = at; at += q.reduce((n, x) => n * x[1].length, 1); return [from, name, q]; })};
    }
    table = t; memo.clear(); said = p;
  }
  function modern(v) {
    const l = table.list; let a = 0, b = l.length - 1; while (a < b) { const m = a + b + 1 >> 1; if (l[m][0] <= v) a = m; else b = m - 1; }
    const [from, name, props] = l[a], p = {}; let n = v - from;
    for (let i = props.length - 1; i >= 0; i--) { const [k, w] = props[i]; p[k] = w[n % w.length]; n = Math.floor(n / w.length); }
    return table.named(name, p);
  }
  /* from: the names of its textures, for the newer blocks made of the same thing */
  const R = (t, o = {}) => { const box = o.box || [BOX]; return Object.assign({id: 0, from: t, t: t.map(tex), full: box !== "x" && box.length === 1 && box[0] === BOX && !o.see, see: false, mix: false, glow: 0}, o, {box}); };
  /* d: which way, and 4 if upside down. shape: the corners, which only 1.13 and newer send */
  function stairs(t, d, shape) {
    const up = d & 4, [lo, hi] = up ? [0, 8] : [8, 16], HALF = [[8, 0, 16, 16], [0, 0, 8, 16], [0, 8, 16, 16], [0, 0, 16, 8]], LEFT = [3, 2, 0, 1], a = HALF[d & 3];
    let s = [a];
    if (shape && shape !== "straight") {
      const n = /left/.test(shape) ? LEFT[d & 3] : LEFT[d & 3] ^ 1, b = HALF[n], both = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
      if (/outer/.test(shape)) s = [both]; else { const o = HALF[(d & 3) ^ 1]; s = [a, [Math.max(o[0], b[0]), Math.max(o[1], b[1]), Math.min(o[2], b[2]), Math.min(o[3], b[3])]]; }
    }
    return R(t, {box: [up ? [0, 8, 0, 16, 16, 16] : [0, 0, 0, 16, 8, 16], ...s.map(q => [q[0], lo, q[1], q[2], hi, q[3]])], see: true});
  }
  make.stairs = stairs;
  /* light, for lobbies without it: how much each block gives */
  const LAMP = {10: 15, 11: 15, 50: 14, 51: 15, 62: 13, 74: 9, 76: 7, 89: 15, 90: 11, 91: 15, 119: 15, 124: 15, 130: 7, 138: 15, 169: 15, 198: 14, 209: 15, 213: 3};
  function make(id, d) { const k = old(id, d); if (k) { k.id = id === 8 ? 9 : id; if (id === 91 && d & 8) k.glow = 0; else if (LAMP[id]) k.lamp = LAMP[id]; if (id === 9 || id === 8 || id === 79) k.dim = true; } return k; }
  function old(id, d) {
    const c = CUBE[id];
    if (c) { const t = typeof c === "string" ? all(c) : lid(c[0], c[1], c[2]); return R(t, id === 30 ? {box: "x", see: true} : /^stained/.test(c) ? {see: true, mix: true} : {glow: id === 91 || id === 169 ? 1 : 0}); }
    if (id > 218 && id < 235) return R(all("chest:" + DYE[id - 219]));
    if (id > 234 && id < 251) return R(all("glazed:" + FLAT[id - 235] + ":" + DYE[((id - 235) * 7 + 3) % 16]));
    if (STAIR[id]) return stairs(STAIR[id], d);
    if (id in FENCE || id === 113) return R(all("planks:" + (id === 113 ? "3a1c20" : WOOD[FENCE[id]])), {box: "fence", see: true});
    if (id in GATE) { const b = [[0, 6, 7, 16, 15, 9]]; return R(all("planks:" + WOOD[GATE[id]]), {box: d & 1 ? b.map(x => turn(x, 1)) : b, see: true}); }
    if (DOOR[id]) return R(all("door:" + DOOR[id]), {box: "door", see: true});
    switch (id) {
      case 1: return R(all(["noise:7e7e7e", "rough:99725f:b08a78", "flat:9f7461", "rough:bcbcbf:8a8a8e", "flat:b6b6ba", "noise:828284", "flat:868688"][d] || "noise:7e7e7e"));
      case 3: return R(d === 2 ? lid("rough:5a3f1c:7a5a30", "topped:5a3f1c:866043", "dirt:866043") : all("dirt:866043"));
      case 5: return R(all("planks:" + (WOOD[d] || WOOD[0])));
      case 6: case 31: case 32: case 59: case 83: case 115: case 141: case 142: return R(all("blades:" + (id === 32 || id === 31 && d === 0 ? "7a5a2c" : id === 59 ? "a8a030" : id === 115 ? "8a2020" : id === 83 ? "8cc860" : "5f9c40")), {box: "x", see: true});
      case 8: case 9: return R(all("water:3458c8"), {box: d ? [[0, 0, 0, 16, 16 - (d & 7) * 2 - 2, 16]] : [BOX], see: true, mix: true});
      case 10: case 11: return R(all("lava:c84808:f8b838"), {glow: 1});
      case 12: return R(all(d ? "rough:b9642a" : "noise:dbd3a0"));
      case 17: case 162: { const k = (id === 162 ? 4 : 0) + (d & 3), a = d & 12, side = "bark:" + (BARK[k] || BARK[0]), top = "rings:" + (WOOD[k] || WOOD[0]) + ":" + (BARK[k] || BARK[0]).split(":")[0]; const w = R(a === 12 ? all(side) : lid(top, side)); w.axis = a === 4 ? 1 : a === 8 ? 2 : 0; return w; }
      case 18: case 161: return R(all("leaves:" + (LEAF[(id === 161 ? 4 : 0) + (d & 3)] || LEAF[0])), {see: true, leaf: true});
      case 20: return R(all("glass:dff4fa"), {see: true});
      case 24: case 179: { const a = id === 24 ? "dcd1a0" : "a7561f"; return R(lid("rough:" + a, (d === 1 ? "chisel:" : d === 2 ? "flat:" : "blocks:") + a)); }
      case 26: return R(["wool:a02020", "planks:" + WOOD[0], "wool:a02020"], {box: [[0, 3, 0, 16, 9, 16]], see: true});
      case 27: case 28: case 66: case 157: return R(all("rail:" + (id === 27 ? "e8c040" : "b0b0b0") + ":7a5a34"), {box: [[0, 0, 0, 16, 1, 16]], see: true, thin: true});
      case 29: case 33: return R(lid("planks:a8925c", "cobble:868686", "cobble:868686"));
      case 35: return R(all("wool:" + DYE[d]));
      case 37: return R(all("flower:f2e02c:e0a010"), {box: "x", see: true});
      case 38: return R(all("flower:" + (FLOWER[d] || FLOWER[0])), {box: "x", see: true});
      case 39: case 40: return R(all(id === 39 ? "shroom:9a7458" : "shroom:d82020"), {box: "x", see: true});
      case 43: case 125: case 181: return R(id === 181 ? all("rough:a7561f") : id === 125 ? all("planks:" + (WOOD[d & 7] || WOOD[0])) : d === 8 ? all("flat:a6a6a6") : SLAB[d & 7]);
      case 44: case 126: case 182: return R(id === 182 ? all("rough:a7561f") : id === 126 ? all("planks:" + (WOOD[d & 7] || WOOD[0])) : SLAB[d & 7], {box: [d & 8 ? [0, 8, 0, 16, 16, 16] : [0, 0, 0, 16, 8, 16]], see: true});
      case 50: case 75: case 76: { const c = id === 50 ? "ffe08a" : id === 76 ? "ff4030" : "501010", b = {1: [1, 3, 7, 3, 13, 9], 2: [13, 3, 7, 15, 13, 9], 3: [7, 3, 1, 9, 13, 3], 4: [7, 3, 13, 9, 13, 15]}[d] || [7, 0, 7, 9, 10, 9]; return R(lid("flat:" + c, "torch:7a5a34:" + c), {box: [b], see: true, glow: id === 75 ? 0 : 1}); }
      case 51: return R(all("blades:ffa020"), {box: "x", see: true, glow: 1});
      case 52: return R(all("bars:26384a"), {see: true});
      case 54: case 130: case 146: return R(all("chest:" + (id === 130 ? "20303a" : "a8742c")), {box: [[1, 0, 1, 15, 14, 15]], see: true});
      case 60: return R(lid("bark:5c3a20", "dirt:866043"), {box: [[0, 0, 0, 16, 15, 16]], see: true});
      case 63: case 176: return R(all((id === 176 ? "wool:" + DYE[0] : "planks:" + WOOD[0])), {box: id === 176 ? [[1, 0, 7, 15, 30, 9]] : [[7, 0, 7, 9, 8, 9], [0, 8, 7, 16, 16, 9]], see: true});
      case 65: case 68: case 177: { const n = {2: 2, 3: 0, 4: 1, 5: 3}[d] || 0; return R(all(id === 65 ? "ladder:8a6a3c" : id === 68 ? "planks:" + WOOD[0] : "wool:" + DYE[0]), {box: [turn(id === 65 ? [0, 0, 0, 16, 16, 1] : id === 68 ? [0, 4, 0, 16, 12, 2] : [1, -14, 0, 15, 14, 1], n)], see: true, thin: id === 65}); }
      case 70: case 72: case 147: case 148: return R(all(id === 70 ? "noise:7e7e7e" : id === 72 ? "planks:" + WOOD[0] : id === 147 ? "flat:f8e03c" : "flat:e0e0e0"), {box: [[1, 0, 1, 15, 1, 15]], see: true});
      case 78: return R(all("flat:f2fafa"), {box: [[0, 0, 0, 16, ((d & 7) + 1) * 2, 16]], see: true});
      case 81: return R(lid("rings:88b070:3a6a24", "pillar:3a7a28"), {box: [[1, 0, 1, 15, 16, 15]], see: true});
      case 89: return R(all("glow:b07c3c:ffe9a0"), {glow: 1});
      case 90: return R(all("portal:5a1ac8:b46cff"), {box: [d & 2 ? [6, 0, 0, 10, 16, 16] : [0, 0, 6, 16, 16, 10]], see: true, mix: true, glow: 1});
      case 92: return R(lid("flat:f2e8e0", "topped:f2e8e0:b0602c"), {box: [[1, 0, 1, 15, 8, 15]], see: true});
      case 95: return R(all("stained:" + DYE[d]), {see: true, mix: true});
      case 96: case 167: { const t = all("door:" + (id === 96 ? "84663a" : "cccccc")), n = {0: 2, 1: 0, 2: 1, 3: 3}[d & 3]; return R(t, {box: [d & 4 ? turn([0, 0, 0, 16, 16, 3], n) : d & 8 ? [0, 13, 0, 16, 16, 16] : [0, 0, 0, 16, 3, 16]], see: true}); }
      case 97: return R(all("noise:7e7e7e"));
      case 98: return R(all(["blocks:7c7c7c", "mossy:7c7c7c", "cracked:7c7c7c", "chisel:7c7c7c"][d & 3]));
      case 99: case 100: return R(all(d === 10 || d === 15 && id === 0 ? "flat:d8d0c0" : id === 99 ? "noise:8e6b52" : "noise:b82522"));
      case 101: return R(all("bars:8a8a8a"), {box: "pane", see: true});
      case 102: return R(all("glass:dff4fa"), {box: "pane", see: true});
      case 160: return R(all("stained:" + DYE[d]), {box: "pane", see: true, mix: true});
      case 106: return R(all("vine:3c7a22"), {box: [d & 1 ? [0, 0, 15, 16, 16, 16] : d & 2 ? [0, 0, 0, 1, 16, 16] : d & 4 ? [0, 0, 0, 16, 16, 1] : [15, 0, 0, 16, 16, 16]], see: true, thin: true});
      case 111: return R(all("noise:2a6a20"), {box: [[1, 0, 1, 15, 1, 15]], see: true});
      case 116: return R(lid("metal:a02028", "rough:17111f:2c2040"), {box: [[0, 0, 0, 16, 12, 16]], see: true});
      case 117: return R(all("flat:b8a050"), {box: [[7, 0, 7, 9, 14, 9], [2, 0, 2, 14, 2, 14]], see: true});
      case 118: return R(lid("water:3458c8", "metal:3c3c40"), {box: [[0, 3, 0, 16, 16, 16]], see: true});
      case 119: case 209: return R(all("stars"), {box: [[0, 0, 0, 16, 12, 16]], see: true});
      case 120: return R(lid("chisel:3c8a76", "rough:dee0a4:c8cc88"), {box: [[0, 0, 0, 16, 13, 16]], see: true});
      case 122: return R(all("rough:17111f:2c1040"), {box: [[4, 0, 4, 12, 16, 12], [2, 3, 2, 14, 10, 14]], see: true});
      case 123: return R(all("lamp:5a3a22:3a2416"));
      case 124: return R(all("lamp:ffd890:c08a50"), {glow: 1});
      case 138: return R(all("stained:a8f0ec"), {box: [[0, 0, 0, 16, 3, 16], [3, 3, 3, 13, 14, 13]], see: true, mix: true, glow: 1});
      case 139: return R(all(d ? "mossy:868686" : "cobble:868686"), {box: "wall", see: true});
      case 140: return R(all("flat:7c4434"), {box: [[5, 0, 5, 11, 6, 11]], see: true});
      case 144: return R(all("noise:a8835f"), {box: [d > 1 ? turn([4, 4, 0, 12, 12, 8], {2: 2, 3: 0, 4: 1, 5: 3}[d] || 0) : [4, 0, 4, 12, 8, 12]], see: true});
      case 145: { const b = [[2, 0, 2, 14, 4, 14], [6, 4, 5, 10, 10, 11], [3, 10, 0, 13, 16, 16]]; return R(all("noise:48484a"), {box: d & 1 ? b.map(x => turn(x, 1)) : b, see: true}); }
      case 151: case 178: return R(lid("table:c8b890", "planks:" + WOOD[1]), {box: [[0, 0, 0, 16, 6, 16]], see: true});
      case 154: return R(all("noise:46464a"), {box: [[0, 10, 0, 16, 16, 16], [4, 4, 4, 12, 10, 12]], see: true});
      case 155: { const w = R(d === 1 ? lid("chisel:ece8e0", "chisel:ece8e0") : d > 1 ? lid("chisel:ece8e0", "pillar:ece8e0") : all("flat:ece8e0")); w.axis = d === 3 ? 1 : d === 4 ? 2 : 0; return w; }
      case 159: return R(all("noise:" + CLAY[d]));
      case 168: return R(all(d === 1 ? "bricks:64a08e:4a7c70" : d === 2 ? "blocks:3c5a4e" : "rough:63988a:7cb8a8"));
      case 171: return R(all("wool:" + DYE[d]), {box: [[0, 0, 0, 16, 1, 16]], see: true});
      case 175: return R(all(d & 8 ? "blades:5f9c40" : d === 0 ? "flower:f4c820:5a3a14" : d === 4 ? "flower:c02430:f0d840" : d === 5 ? "flower:e8b8e0:f0d840" : d === 1 ? "flower:c088d8:e8d8f0" : "blades:5f9c40"), {box: "x", see: true});
      case 198: return R(all("flat:f4ecdc"), {box: [d > 3 ? [0, 7, 7, 16, 9, 9] : d > 1 ? [7, 7, 0, 9, 9, 16] : [7, 0, 7, 9, 16, 9]], see: true, glow: 1});
      case 199: return R(all("rough:5e3a5e:7a4f7a"), {box: [[3, 0, 3, 13, 16, 13]], see: true});
      case 202: { const w = R(lid("chisel:aa80aa", "pillar:aa80aa")); w.axis = d & 4 ? 1 : d & 8 ? 2 : 0; return w; }
      case 204: case 205: return R(all("tiles:a97da9"), id === 205 ? {box: [d & 8 ? [0, 8, 0, 16, 16, 16] : [0, 0, 0, 16, 8, 16]], see: true} : {});
      case 207: return R(all("blades:5f9c40"), {box: "x", see: true});
      case 208: return R(lid("noise:947940", "topped:947940:866043", "dirt:866043"), {box: [[0, 0, 0, 16, 15, 16]], see: true});
      case 213: return R(all("lava:5a2010:e0701c"), {glow: 1});
      case 216: { const w = R(lid("rings:dad6bc:c8c2a4", "pillar:e2dec8")); w.axis = d & 4 ? 1 : d & 8 ? 2 : 0; return w; }
      case 218: return R(all("oven:606060"));
      case 251: return R(all("flat:" + FLAT[d]));
      case 252: return R(all("rough:" + FLAT[d] + ":" + DYE[d]));
      case 255: return R(all("chisel:5a4a5c"));
      case 217: case 36: case 55: case 69: case 77: case 93: case 94: case 131: case 132: case 143: case 149: case 150: case 166: case 104: case 105: case 127: case 34: return null; /* nothing to see, or too small to */
    }
    return R(all("noise:7e7e7e"));
  }

  /* ---------- the blocks as triangles ---------- */
  const FACES = [ /* where it looks, its corners (1: the far side), which two axes the texture runs along, how bright */
    {n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], u: 0, v: 2, t: 0, s: 1}, {n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], u: 0, v: 2, t: 1, s: .55},
    {n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], u: 0, v: 1, t: 2, s: .82}, {n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], u: 0, v: 1, t: 2, s: .82},
    {n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], u: 2, v: 1, t: 2, s: .66}, {n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], u: 2, v: 1, t: 2, s: .66}];
  function mesh(L, yaw, floor) {
    const {w: W, h: H, ids, light, at} = L, fx = -Math.sin(yaw), fz = Math.cos(yaw);
    /* blocks between the camera and the player would hide everything: gone, but not the floor */
    const cut = new Uint16Array(ids), top = Math.ceil(floor - .01);
    const far = (x, z) => (x + .5 - at[0]) * fx + (z + .5 - at[2]) * fz;
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) if (far(x, z) < -.3) for (let y = top; y < H; y++) cut[(y * W + z) * W + x] = 0;
    const px = Math.floor(at[0]), pz = Math.floor(at[2]); for (let y = top; y < top + 2; y++) cut[(y * W + pz) * W + px] = 0;
    const id = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= W ? 0 : cut[(y * W + z) * W + x];
    const lit = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= W ? (L.sky ? 15 : 0) : light[(y * W + z) * W + x];
    const solid = v => { if (!v) return false; const k = what(v); return !!k && k.full; };
    const kin = (v, k) => { const q = v && what(v); return !!q && q.id === k.id; };
    const out = [[], []]; /* each: x, y, z, u, v, layer, shade, light from blocks, light from the sky, glow */
    const quad = (o, k, v, uv, layer, shade, bl, sl) => { for (const i of [0, 1, 2, 0, 2, 3]) o.push(v[i][0], v[i][1], v[i][2], uv[i][0], uv[i][1], layer, shade[i], bl[i], sl[i], k.glow); };
    const same = [0, 0, 0, 0];
    for (let y = 0; y < H; y++) for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
      const v = cut[(y * W + z) * W + x]; if (!v) continue;
      /* only what the camera can see, with some room to move */
      const a = far(x, z), side = Math.abs((x + .5 - at[0]) * fz - (z + .5 - at[2]) * fx); if (a < -7 || side > (a + 9) * .95 + 3) continue;
      const k = what(v); if (!k) continue;
      const o = out[k.mix ? 1 : 0];
      if (k.full || k.box.length === 1 && k.box[0] === BOX) {
        for (let f = 0; f < 6; f++) {
          const F = FACES[f], nx = x + F.n[0], ny = y + F.n[1], nz = z + F.n[2], nb = id(nx, ny, nz);
          if (ny < 0 || nx < 0 || nz < 0 || nx >= W || nz >= W || solid(nb) || k.see && !k.leaf && kin(nb, k)) continue;
          const sh = [], bl = [], sl = [], pts = [], uv = [];
          const ax = F.n[0] ? 1 : 0, bx = F.n[2] ? 1 : 2; /* the two axes the face lies along */
          for (let i = 0; i < 4; i++) {
            const c = F.c[i], da = [0, 0, 0], db = [0, 0, 0]; da[ax] = c[ax] * 2 - 1; db[bx] = c[bx] * 2 - 1;
            const A = id(nx + da[0], ny + da[1], nz + da[2]), B = id(nx + db[0], ny + db[1], nz + db[2]), C = id(nx + da[0] + db[0], ny + da[1] + db[1], nz + da[2] + db[2]);
            const sa = solid(A), sb = solid(B), sc = solid(C) || sa && sb; let n = 1, l = lit(nx, ny, nz), b = l >> 4, s = l & 15;
            if (!sa) { l = lit(nx + da[0], ny + da[1], nz + da[2]); b += l >> 4; s += l & 15; n++; }
            if (!sb) { l = lit(nx + db[0], ny + db[1], nz + db[2]); b += l >> 4; s += l & 15; n++; }
            if (!sc) { l = lit(nx + da[0] + db[0], ny + da[1] + db[1], nz + da[2] + db[2]); b += l >> 4; s += l & 15; n++; }
            sh.push(F.s * [1, .84, .7, .56][sa + sb + sc]); bl.push(b / n / 15); sl.push(s / n / 15);
            pts.push([x + c[0], y + c[1], z + c[2]]);
            uv.push([c[F.u], F.v === 1 ? 1 - c[1] : c[2]]);
          }
          let t = F.t;
          if (k.axis) { const end = k.axis === 1 ? f > 3 : f === 2 || f === 3; t = end ? 0 : 2; if (k.axis === 1 && f < 4 || k.axis === 2 && f > 3) for (const q of uv) q.reverse(); }
          quad(o, k, pts, uv, k.t[t], sh, bl, sl);
        }
        continue;
      }
      /* the other shapes: lit by the brightest block next to them */
      let b = 0, s = 0; for (const [i, j, m] of [[0, 0, 0], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { const l = lit(x + i, y + j, z + m); b = Math.max(b, l >> 4); s = Math.max(s, l & 15); }
      const bl = [b / 15, b / 15, b / 15, b / 15], sl = [s / 15, s / 15, s / 15, s / 15];
      if (k.box === "x") {
        for (const [x0, z0, x1, z1] of [[.15, .15, .85, .85], [.85, .15, .15, .85]])
          for (const back of [0, 1]) { const p = [[x + x0, y, z + z0], [x + x1, y, z + z1], [x + x1, y + 1, z + z1], [x + x0, y + 1, z + z0]], uv = [[0, 1], [1, 1], [1, 0], [0, 0]]; if (back) { p.reverse(); uv.reverse(); } quad(o, k, p, uv, k.t[2], [.95, .95, .95, .95], bl, sl); }
        continue;
      }
      let boxes = k.box;
      if (typeof boxes === "string") {
        const joins = (i, j) => { const n = id(x + i, y, z + j); if (!n) return false; const q = what(n); return !!q && (q.full || typeof q.box === "string" && q.box === k.box); };
        const [N, S, E, w] = k.joins || [joins(0, -1), joins(0, 1), joins(1, 0), joins(-1, 0)];
        if (k.box === "door") {
          /* the bottom half knows which way it faces, the top half which side the hinge is on */
          const up = v & 8, low = up ? id(x, y - 1, z) : v, high = up ? v : id(x, y + 1, z), dir = low & 3, open = low & 4;
          boxes = [turn([0, 0, 0, 3, 16, 16], (open ? dir + (high & 1 ? 3 : 1) : dir) & 3)];
        } else if (k.box === "fence") { boxes = [[6, 0, 6, 10, 16, 10]]; for (const [on, q] of [[N, [7, 0, 9, 6]], [S, [7, 10, 9, 16]], [w, [0, 7, 6, 9]], [E, [10, 7, 16, 9]]]) if (on) boxes.push([q[0], 6, q[1], q[2], 9, q[3]], [q[0], 12, q[1], q[2], 15, q[3]]); }
        else if (k.box === "wall") { boxes = k.post === false ? [] : [[4, 0, 4, 12, 16, 12]]; for (const [on, q] of [[N, [5, 0, 11, 4]], [S, [5, 12, 11, 16]], [w, [0, 5, 4, 11]], [E, [12, 5, 16, 11]]]) if (on) boxes.push([q[0], 0, q[1], q[2], 13, q[3]]); }
        else { const none = !N && !S && !E && !w; boxes = []; if (k.joins && none) boxes.push([7, 0, 7, 9, 16, 9]); else if (N || S || none) boxes.push([7, 0, N || none ? 0 : 7, 9, 16, S || none ? 16 : 9]); if (E || w || none) boxes.push([w || none ? 0 : 7, 0, 7, E || none ? 16 : 9, 16, 9]); }
      }
      for (const B of boxes) for (let f = 0; f < 6; f++) {
        const F = FACES[f]; if (k.thin && f > 1 && B[4] - B[1] < 2) continue;
        /* against a whole block: can't be seen */
        const ax = F.n[0] ? 0 : F.n[1] ? 1 : 2, pos = F.n[ax] > 0, edge = pos ? B[ax + 3] === 16 : B[ax] === 0;
        if (edge) { const nb = id(x + F.n[0], y + F.n[1], z + F.n[2]); if (solid(nb) || k.mix && kin(nb, k)) continue; }
        const pts = [], uv = [];
        for (const c of F.c) { const p = [0, 1, 2].map(i => B[i + (c[i] ? 3 : 0)] / 16); pts.push([x + p[0], y + p[1], z + p[2]]); uv.push([p[F.u], F.v === 1 ? 1 - p[1] : p[2]]); }
        quad(o, k, pts, uv, k.t[F.t], [F.s, F.s, F.s, F.s], bl, sl);
      }
    }
    return out.map(a => new Float32Array(a));
  }

  /* ---------- light, for the versions that don't send it with the blocks ----------
     As the game does it: 15 from the sky straight down, and from every lamp, one less for each block further. */
  function glow(L) {
    const {w: W, h: H, ids} = L, n = ids.length, S = W * W, out = new Uint8Array(n), pass = new Uint8Array(n), kinds = new Map();
    for (let i = 0; i < n; i++) {
      const v = ids[i]; if (!v) { pass[i] = 1; continue; }
      let k = kinds.get(v); if (!k) { const q = what(v); kinds.set(v, k = {p: !q || !q.full ? q && (q.leaf || q.dim) ? 2 : 1 : 0, g: q ? q.lamp || (q.glow ? 15 : 0) : 0}); }
      pass[i] = k.p; if (k.g) out[i] = k.g << 4;
    }
    const spread = shift => {
      let now = [];
      for (let i = 0; i < n; i++) { const l = out[i] >> shift & 15; if (l > 1 && (shift || edge(i))) now.push(i); }
      while (now.length) {
        const next = [];
        for (const i of now) {
          const l = out[i] >> shift & 15, x = i % W, z = (i % S - x) / W;
          for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, z > 0 ? i - W : -1, z < W - 1 ? i + W : -1, i - S, i + S]) {
            if (j < 0 || j >= n || !pass[j]) continue;
            const to = l - pass[j]; if (to > (out[j] >> shift & 15)) { out[j] = out[j] & (shift ? 15 : 240) | to << shift; if (to > 1) next.push(j); }
          }
        }
        now = next;
      }
    };
    /* only the sky's blocks next to darker ones have anything to give */
    const edge = i => { const x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && pass[j] && (out[j] & 15) < 14) return true; return false; };
    if (L.sky) for (let c = 0; c < S; c++) { let l = 15; for (let y = H - 1; y >= 0 && l > 0; y--) { const i = y * S + c; if (!pass[i]) break; l -= pass[i] - 1; out[i] |= l; } }
    spread(4); spread(0);
    return out;
  }

  /* ---------- where to look: as the server turns the player, unless that's straight at a wall ---------- */
  function look(L, floor) {
    const {w: W, h: H, ids, at} = L;
    const openness = yaw => {
      let sum = 0, n = 0;
      for (let i = -3; i <= 3; i++) for (const up of [-.05, .08, .25]) {
        const a = yaw + i * .16, dx = -Math.sin(a), dz = Math.cos(a); let d = 1, hit = 0;
        for (; d < 50; d += .5) {
          const x = Math.floor(at[0] + dx * d), y = Math.floor(floor + 2.5 + up * d), z = Math.floor(at[2] + dz * d);
          if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= W) break;
          const v = ids[(y * W + z) * W + x]; if (v) { const k = what(v); if (k && k.full) { hit = 1; break; } }
        }
        sum += hit ? Math.min(d, 36) : 14; n++; /* open sky is fine, something far away is better */
      }
      return sum / n;
    };
    const first = L.yaw * Math.PI / 180, was = openness(first); let best = first, top = was;
    for (let i = 1; i < 8; i++) { const s = openness(first + i * Math.PI / 4); if (s > top) { top = s; best = first + i * Math.PI / 4; } }
    return was > 7 && was > top * .4 ? first : best;
  }
  function ground(L) {
    const {w: W, ids, at} = L, x = Math.floor(at[0]), z = Math.floor(at[2]);
    for (let y = Math.floor(at[1] + .01); y >= Math.max(0, at[1] - 24); y--) {
      const v = ids[(y * W + z) * W + x], k = v && what(v);
      if (k && k.box !== "x" && !k.mix) return y + (k.full ? 1 : Array.isArray(k.box) ? Math.max(...k.box.map(b => b[4])) / 16 : 1);
    }
    return at[1];
  }

  /* ---------- drawing ---------- */
  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 t; layout(location=2) in vec4 l;
  uniform mat4 m; uniform vec3 eye; out vec3 uv; out vec4 lit; out float dist;
  void main(){ uv = t; lit = l; dist = length(p - eye); gl_Position = m * vec4(p, 1.); }`;
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DArray;
  uniform sampler2DArray tex; uniform vec3 day, fog; uniform float cut; in vec3 uv; in vec4 lit; in float dist; out vec4 o;
  void main(){ vec4 c = texture(tex, uv); if (c.a < cut) discard;
    vec3 k = max(day * pow(lit.z, 1.6), vec3(1., .86, .66) * pow(lit.y, 1.7)) * .92 + .08;
    vec3 rgb = c.rgb * mix(k * lit.x, vec3(1.08), lit.w * .85);
    o = vec4(mix(rgb, fog, smoothstep(44., 78., dist)), cut > .4 ? 1. : c.a); }`;
  const SKYV = `#version 300 es
  out vec2 q; void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(q, 1., 1.); }`;
  /* the sky, with square clouds */
  const SKYF = `#version 300 es
  precision highp float; in vec2 q; uniform vec3 fx, fy, fz, high, low, cloud, pos; out vec4 o;
  float h(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
  void main(){ vec3 d = normalize(fz + fx * q.x + fy * q.y); vec3 c = mix(low, high, smoothstep(0., .42, d.y));
    if (d.y > .02) { vec2 p = (pos.xz + d.xz / d.y * 70.) / 14.; float n = h(floor(p)) * .5 + h(floor(p / 3.)) * .6; c = mix(c, cloud, step(.68, n) * .75 * smoothstep(.06, .2, d.y)); }
    o = vec4(c, 1.); }`;
  let gl, sky, prog, cv, tiles, parts = [], scene = null, showing = "", cam = null;
  function program(v, f) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); }
    gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return {p, u};
  }
  function upload(L, yaw, floor) {
    const made = mesh(L, yaw, floor);
    for (const p of parts) { gl.deleteBuffer(p.b); gl.deleteVertexArray(p.a); }
    parts = made.map(data => {
      const a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [i, n, at] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, at); }
      return {a, b, n: data.length / 10};
    });
    gl.bindVertexArray(null);
    if (tiles) gl.deleteTexture(tiles);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tiles = gl.createTexture());
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 16, 16, names.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    names.forEach((n, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 16, 16, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels(n)));
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    const P = (k, v) => gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v), af = gl.getExtension("EXT_texture_filter_anisotropic");
    P(gl.TEXTURE_MAG_FILTER, gl.NEAREST); P(gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR); P(gl.TEXTURE_MAX_LEVEL, 3);
    if (af) gl.texParameterf(gl.TEXTURE_2D_ARRAY, af.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  /* the server's own time of day, never darker than early evening so the lobby can be seen */
  function daylight() {
    if (!scene.sky) return {day: [.5, .46, .44], high: [.05, .03, .04], low: [.09, .05, .06], cloud: [.09, .05, .06]};
    const t = scene.time === undefined ? 6000 : Math.abs(scene.time) % 24000, up = Math.max(0, Math.min(1, Math.cos((t - 6000) / 12000 * Math.PI) * 2 + .5)), m = (a, b) => a.map((v, i) => v + (b[i] - v) * up);
    return {day: m([.34, .38, .52], [1, 1, .98]), high: m([.03, .05, .12], [.36, .56, .94]), low: m([.09, .12, .22], [.7, .83, .98]), cloud: m([.14, .17, .27], [1, 1, 1])};
  }
  /* turn: round the player, in radians. near: how far the camera has flown towards their face, 0 to 1 */
  let turnNow = 0, nearNow = 0;
  function draw() {
    if (!scene || !gl || gl.isContextLost()) return;
    const wide = Math.min(2560, Math.round(cv.offsetWidth * (parseFloat(document.documentElement.style.zoom) || 1) * Math.min(2, devicePixelRatio))); if (!wide) return;
    const W = Math.max(640, wide), H = Math.round(W * 9 / 16); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const {at, floor} = scene, yaw = scene.look + turnNow, pitch = cam.pitch * Math.PI / 180, f = 1 / Math.tan(cam.fov * Math.PI / 360);
    const F = [-Math.sin(yaw), 0, Math.cos(yaw)], R = [-F[2], 0, F[0]];
    const cp = Math.cos(pitch), sp = Math.sin(pitch), Z = [F[0] * cp, -sp, F[2] * cp], U = [F[0] * sp, cp, F[2] * sp];
    const eye = [at[0] - F[0] * cam.back, floor + cam.up, at[2] - F[2] * cam.back];
    /* to the face, along the line that keeps it in the same place on the screen */
    const face = [at[0], floor + 1.62, at[2]]; for (let i = 0; i < 3; i++) eye[i] += (face[i] - eye[i]) * nearNow;
    const n = .2, fr = 260, a = 16 / 9, dot = (v, w) => v[0] * w[0] + v[1] * w[1] + v[2] * w[2], k = (fr + n) / (fr - n), q = 2 * fr * n / (fr - n), m = new Float32Array(16);
    for (let i = 0; i < 3; i++) { m[i * 4] = R[i] * f / a; m[i * 4 + 1] = U[i] * f; m[i * 4 + 2] = Z[i] * k; m[i * 4 + 3] = Z[i]; }
    m[12] = -dot(R, eye) * f / a; m[13] = -dot(U, eye) * f; m[14] = -dot(Z, eye) * k - q; m[15] = -dot(Z, eye);
    const d = daylight();
    gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(sky.p); gl.uniform3fv(sky.u.fx, R.map(v => v * a / f)); gl.uniform3fv(sky.u.fy, U.map(v => v / f)); gl.uniform3fv(sky.u.fz, Z); gl.uniform3fv(sky.u.high, d.high); gl.uniform3fv(sky.u.low, d.low); gl.uniform3fv(sky.u.cloud, d.cloud); gl.uniform3fv(sky.u.pos, eye);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.useProgram(prog.p); gl.uniformMatrix4fv(prog.u.m, false, m); gl.uniform3fv(prog.u.eye, eye); gl.uniform3fv(prog.u.day, d.day); gl.uniform3fv(prog.u.fog, d.low);
    gl.uniform1f(prog.u.cut, .5); gl.bindVertexArray(parts[0].a); gl.drawArrays(gl.TRIANGLES, 0, parts[0].n);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(prog.u.cut, .02); gl.bindVertexArray(parts[1].a); gl.drawArrays(gl.TRIANGLES, 0, parts[1].n);
    gl.bindVertexArray(null);
  }

  /* ---------- which lobby ---------- */
  async function best() {
    if (!window.caches || !window.DecompressionStream) return null;
    try {
      if (!await caches.has(CACHE)) return null;
      const c = await caches.open(CACHE), t = JSON.parse(localStorage.getItem(TIME) || "{}"), key = r => decodeURIComponent(r.url.split("/nexus-lobby/")[1] || "");
      const list = (await c.keys()).map(r => ({r, k: key(r)})).sort((a, b) => ((t[b.k] && t[b.k].ms) || 0) - ((t[a.k] && t[a.k].ms) || 0));
      for (const x of list) { const res = await c.match(x.r); if (res) return {key: x.k + "@" + res.headers.get("X-Saved"), res}; }
    } catch (e) {}
    return null;
  }
  async function open(res) {
    const u = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), n = u.indexOf(10), head = JSON.parse(new TextDecoder().decode(u.subarray(0, n)));
    const size = head.w * head.w * head.h, lit = head.v === 1 || head.light; if (!(head.v === 1 || head.v === 2) || u.length !== n + 1 + size * (lit ? 3 : 2)) throw new Error("a lobby from another version");
    const L = Object.assign(head, {ids: new Uint16Array(u.slice(n + 1, n + 1 + size * 2).buffer), light: lit ? u.slice(n + 1 + size * 2) : null});
    await words(head.p || 47);
    if (!lit) L.light = glow(L);
    return L;
  }
  /* shows the lobby if there is one. Says how bright it is where the player stands, or null: then Home keeps its own scene */
  async function show(camera) {
    cam = camera; cv = $("#hsLobby");
    const b = await best(); if (!b) return hide();
    if (b.key === showing) { draw(); return scene.bright; }
    const L = await open(b.res);
    if (!gl) {
      gl = cv.getContext("webgl2", {antialias: true, alpha: false, powerPreference: "low-power"}); if (!gl) return null;
      prog = program(VS, FS); sky = program(SKYV, SKYF);
      cv.addEventListener("webglcontextlost", () => { gl = tiles = null; parts = []; showing = ""; const old = cv; cv = old.cloneNode(); old.replaceWith(cv); hide(); dispatchEvent(new Event("nexus:lobbylost")); }, {once: true});
      new ResizeObserver(() => draw()).observe(cv);
    }
    L.floor = ground(L); L.look = look(L, L.floor); upload(L, L.look, L.floor);
    const l = L.light[(Math.min(L.h - 1, Math.floor(L.floor) + 1) * L.w + Math.floor(L.at[2])) * L.w + Math.floor(L.at[0])];
    scene = {at: L.at, floor: L.floor, look: L.look, sky: L.sky, time: L.time}; showing = b.key;
    scene.bright = Math.max(.45, (l >> 4) / 15, (l & 15) / 15 * (L.sky ? daylight().day[0] : 0));
    draw(); $("#hs").classList.add("lobby");
    return scene.bright;
  }
  function hide() { scene = null; showing = ""; $("#hs").classList.remove("lobby"); return null; }

  window.NLobby = {show, get on() { return !!scene; }, move(turn, near) { turnNow = turn; nearNow = near; draw(); }};
})();
