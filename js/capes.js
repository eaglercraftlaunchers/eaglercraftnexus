/* Eaglercraft Nexus: the Locker's capes. All of them were drawn for Nexus.
   Each cape is the 10x16 picture on the outside of the cape, one letter per pixel. "." is the background, which fades
   through the bg colors from top to bottom. To add one, add a line to CAPES; the id is what's saved, so don't change it later.
   NXCapes.texture(cape) draws the 64x32 picture the games use: none of them takes a bigger one.
   hd: a 256x128 picture of the same cape, which the Locker shows instead (NXCapes.load(cape), then NXCapes.look(cape)).
   side: the color of the cape's edges and inside, if not a darker background. */
(function () {
  const CAPES = [
    /* the Nexus logo; v goes up when a cape is redrawn, so saved ones are brought up to date (js/locker.js) */
    {id: "nexus", v: 3, name: "Nexus", hd: "images/capes/nexus.png", side: "#221529", bg: ["#100e13"], pal: {w: "#ece4e4", k: "#2c2b32", p: "#dc4fe8", v: "#9038ea", d: "#451078"}, px: [
      "kwwww.....", "kwk.......", "kwww......", "kwk.......", "kwwww.....", "kkdp...p..", "..dpp..p..", "..dp.p.p..", "..dp..pp..", "..dp...p..", "..dddv...v", "....d.v.v.", "......dv..", "....d.v.v.", "....dv...v", "....dd..dd"]},
    {id: "amethyst", name: "Amethyst", bg: ["#17131f", "#2a2140"], pal: {a: "#f3d9ff", b: "#c187f5", c: "#8447c9", d: "#55298c", s: "#3d3a47", t: "#57535f"}, px: [
      "..........", "....a.....", "...abc....", "...abc....", "...abc..a.", ".a.abc.abc", "abcabc.abc", "abcabcdabc", "abcabcdabc", "dbcabcdbcd", ".dcabcdbc.", ".dcbbcdcd.", "..dcbcdd..", ".sdccdds..", "sttsddstts", "tsttssttst"]},
    {id: "honeycomb", name: "Honeycomb", bg: ["#ffc83d", "#e98a15"], pal: {o: "#9a4d08", h: "#ffe9a0", d: "#fff0b8"}, px: [
      "o....o....", "oh...oh...", "o....o....", ".o..odo..o", "..oo.ddoo.", "..o..ddo..", "..oh...oh.", "..o....o..", "..oo...oo.", ".oddo.o..o", "oddddo....", "oddddoh...", "o.dd.o....", ".o..o.o..o", "..oo...oo.", "..o....o.."]},
    {id: "toadstool", name: "Toadstool", bg: ["#274d3a", "#12281f"], pal: {r: "#d8323c", d: "#98202f", w: "#fff4e6", s: "#e9d3b4", t: "#bb9c78", g: "#4f9a4b", h: "#76c25d"}, px: [
      "..........", "..........", "...rrrr...", "..rwwrrr..", ".rrwwrrrr.", ".rrrrrwwr.", "rwwrrrwwrr", "rwwrrrrrrd", "drrrwwrrdd", ".dddwwddd.", "...stts...", "...ssst...", "...ssst...", ".h.ssst.h.", "hghsstghgh", "gggggggggg"]},
    {id: "axolotl", name: "Axolotl", bg: ["#2f9fb5", "#14506f"], pal: {p: "#ffc0d8", q: "#f491b8", g: "#d9488b", k: "#2a1626", b: "#9be8ef", w: "#ffe2ee"}, px: [
      "..........", ".b......b.", "..........", "g........g", ".g.pppp.g.", "g.pppppp.g", ".gppppppg.", "g.pkppkp.g", ".gpppppqg.", "g.wqkkqw.g", "...qqqq...", "...pppp.b.", "..qppppq..", ".b.pppp...", "...qppq...", "....qq...."]},
    {id: "koi", name: "Koi", bg: ["#1c6f86", "#0c2f4d"], pal: {w: "#fff6ec", o: "#ff7a2f", d: "#d44b17", s: "#d8cfc8", r: "#3b93a6", k: "#1a1a22"}, px: [
      "..rrrr....", ".......r..", "....oo....", "...ookw...", "..woooww..", "..wwooww..", ".swwwwwws.", "..wowwww..", "..ooowws..", "..dooow...", "...doww...", "...wwo....", "...soo....", "..wsdos.r.", ".ws..sw...", ".s.rr.s..."]},
    {id: "potion", name: "Potion", bg: ["#3a2140", "#1c1026"], pal: {c: "#a9723f", d: "#754a26", g: "#cfe9f2", h: "#ffffff", m: "#ff5ca8", n: "#c62d83", l: "#ff9fcf", b: "#8b62a0"}, px: [
      "..........", "....cc....", "....cd....", "...gggg...", "....hg....", "....hg....", "...h..g...", "..h....g..", ".h.l....g.", ".hllmmmmg.", ".hmmmlmmg.", ".hmlmmmng.", ".gmmmmnng.", "..gmnnng..", "...gggg...", ".........."]},
    {id: "lantern", name: "Lantern", bg: ["#141b33", "#2a2347"], pal: {i: "#59617c", j: "#3a405a", y: "#fff3b0", o: "#ffb83e", d: "#e27a1f", g: "#4a3a52"}, px: [
      "....i.....", "....j.....", "....i.....", "....j.....", "...iiii...", "...j..j...", "..iiiiii..", ".gjjjjjjg.", ".gioyyoig.", "ggjyyyyjgg", "ggioyyoigg", "ggjdoodjgg", ".gjjjjjjg.", ".giiiiiig.", "..g....g..", ".........."]},
    {id: "bee", name: "Bumblebee", bg: ["#8fd0f5", "#c9ecff"], pal: {y: "#ffcf3a", o: "#e8a21c", k: "#2b2024", w: "#ffffff", v: "#dff3ff", g: "#5fae4e", h: "#7ccb63", p: "#ff86b0"}, px: [
      "..........", "...k..k...", "....kk....", "...yyyy...", "..ykyyky..", "wwyyyyyyww", "wvkkkkkkvw", "wvyyyyyyvw", ".wkkkkkkw.", "..yyyyyo..", "..kkkkkk..", "...oooo...", "....kk....", ".p......p.", "hphhhhhhph", "gghgghgghg"]},
    {id: "rainbow", name: "Rainbow", bg: ["#ffffff"], pal: {r: "#f0525f", o: "#ff9a3d", y: "#ffdd4a", g: "#55c46a", b: "#4aa3f0", p: "#9a62e8"}, px: [
      "rrrrrrrooo", "rrrrrooooo", "rrrooooyyy", "rooooyyyyy", "oooyyyyggg", "oyyyyggggg", "yyyggggbbb", "yggggbbbbb", "gggbbbbppp", "gbbbbppppp", "bbbpppprrr", "bpppprrrrr", "ppprrrrooo", "prrrrooooo", "rrrooooyyy", "rooooyyyyy"]},
    {id: "heart", name: "Pixel Heart", bg: ["#3a0d1e", "#1d0710"], pal: {r: "#ff3b5c", d: "#b81a3c", w: "#ffd0d8", k: "#10040a"}, px: [
      "..........", "..........", "..........", ".kkk..kkk.", "krrrkkrrrk", "krwwrrrrrk", "krwrrrrrrk", "krrrrrrrdk", "krrrrrrrdk", ".krrrrrdk.", "..krrrdk..", "...krdk...", "....kk....", "..........", "..........", ".........."]},
    {id: "cat", name: "Midnight Cat", bg: ["#f7a76c", "#c2547d", "#5a2d73"], pal: {k: "#17131f", e: "#ffe25c", n: "#f58ca8", m: "#ffeccc", d: "#2a2338"}, px: [
      "......mmm.", ".....mmmmm", ".....mmmmm", ".....mmmmm", "......mmm.", "..........", ".k....k...", ".kk..kk...", ".kkkkkk...", ".kekkek...", ".kkknkk...", "..kkkk..k.", "..kkkkk..k", ".kkkkkkk.k", ".kkdkkkkkk", "dddddddddd"]},
    {id: "ghost", name: "Ghost", bg: ["#2c3350", "#151828"], pal: {w: "#f4f6ff", s: "#c3cbe8", k: "#1b1e30", p: "#ffa7bd", t: "#5a6590"}, px: [
      ".t......t.", "..........", "...wwww...", "..wwwwww..", ".wwwwwwww.", ".wkkwwkkw.", ".wkkwwkkw.", ".wwwwwwww.", ".wpwkkwpw.", ".wwwkkwww.", ".wwwwwwws.", ".wwwwwwss.", ".wwwwwwss.", ".ws.ws.ws.", ".s..s...s.", "t........t"]},
    {id: "slime", name: "Slimeball", bg: ["#e8f7d2", "#b9e58f"], pal: {g: "#5cc04a", h: "#a6ee8c", d: "#3a8f35", k: "#1d4a22", w: "#ffffff"}, px: [
      "gggggggggg", "gggggggggg", "dggdggggdg", ".gd.dgg.d.", ".d...gg...", ".....dg...", "......d...", "..........", "..gggggg..", ".ghhggggg.", ".ghgggggd.", ".gkkggkkd.", ".gkkggkkd.", ".gggkkggd.", ".ggggggdd.", "..dddddd.."]},
    {id: "circuit", name: "Redstone", bg: ["#2b2b31", "#1b1b20"], pal: {r: "#ff3a2e", d: "#8d1510", y: "#ffd0a0", s: "#494951"}, px: [
      "s...r....s", "....r.....", "..rrr.....", "..r.......", "..r..rrr..", "..y..r.r..", ".....r.r..", "ssssrr.yss", "....r.....", ".rrrr..ddd", ".r.....d..", ".r..yrrd..", ".y..r.....", "....rrrr..", "s......r.s", "s......r.s"]}
  ];

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const css = c => `rgb(${c.map(Math.round)})`;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  function bgAt(c, y) {
    if (c.bg.length < 2) return rgb(c.bg[0]);
    const p = y / 15 * (c.bg.length - 1), i = Math.min(Math.floor(p), c.bg.length - 2);
    return mix(rgb(c.bg[i]), rgb(c.bg[i + 1]), Math.round((p - i) * 5) / 5); /* in steps, so it still looks like pixel art */
  }
  const pixel = (c, x, y) => { const k = c.px[y][x]; return k === "." ? bgAt(c, y) : rgb(c.pal[k]); };

  const load = c => c.hd ? new Promise((ok, no) => { const i = new Image(); i.onload = () => { c.img = i; ok(c); }; i.onerror = no; i.src = c.hd; }) : Promise.resolve(c);
  const look = c => c.img || texture(c);
  /* just the picture, for the buttons */
  function front(c, cv) {
    if (c.img) { cv.width = 40; cv.height = 64; cv.getContext("2d").drawImage(c.img, -4, -4); return cv; }
    cv.width = 10; cv.height = 16;
    const g = cv.getContext("2d");
    for (let y = 0; y < 16; y++) for (let x = 0; x < 10; x++) { g.fillStyle = css(pixel(c, x, y)); g.fillRect(x, y, 1, 1); }
    return cv;
  }
  /* the whole cape: outside at (1,1), its four edges around that, and a plain dark inside at (12,1) */
  function texture(c) {
    const cv = document.createElement("canvas"); cv.width = 64; cv.height = 32;
    const g = cv.getContext("2d"), dark = [10, 6, 14], side = c.side && rgb(c.side), dot = (x, y, col) => { g.fillStyle = css(col); g.fillRect(x, y, 1, 1); };
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 10; x++) { dot(1 + x, 1 + y, pixel(c, x, y)); dot(12 + x, 1 + y, side || mix(bgAt(c, y), dark, .45)); }
      dot(0, 1 + y, side || mix(pixel(c, 0, y), dark, .25)); dot(11, 1 + y, side || mix(pixel(c, 9, y), dark, .25));
    }
    for (let x = 0; x < 10; x++) { dot(1 + x, 0, side || pixel(c, x, 0)); dot(11 + x, 0, side || mix(pixel(c, x, 15), dark, .25)); }
    return cv;
  }
  window.NXCapes = {list: CAPES, find: id => CAPES.find(c => c.id === id) || null, front, texture, load, look};
})();
