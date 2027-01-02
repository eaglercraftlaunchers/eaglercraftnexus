/* ============================================================
   EAGLERCRAFT NEXUS: the blocks of 1.13 and newer, for js/lobby.js, which loads this only for a lobby from one of them.
   From 1.13 a block has a name ("oak_stairs") and properties (facing: "north"), and there are over a thousand of them, so
   most are worked out from the words in the name: the end says the shape (_stairs, _slab, _wall), the rest what it's made of.
   data/lobby/<protocol>.json has the names and properties in the order that version numbers them (scripts/lobby-blocks.js makes it).
   ============================================================ */
window.NLobbyNames = ({R, make, turn, DYE, CLAY, WOOD, BARK, LEAF}) => {
  const all = t => [t, t, t], lid = (top, side, bottom) => [top, bottom || top, side], has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const DYES = "white orange magenta light_blue yellow lime pink gray light_gray cyan purple blue brown green red black".split(" ");
  const CONCRETE = "cfd5d6 e06101 a9309f 2489c7 f1af15 5ea919 d6658f 373a3e 7d7d73 157788 64209c 2d2f8f 603c20 495b24 8e2121 080a0f".split(" ");
  const TREES = { /* planks, bark, leaves */
    oak: [WOOD[0], BARK[0], LEAF[0]], spruce: [WOOD[1], BARK[1], LEAF[1]], birch: [WOOD[2], BARK[2], LEAF[2]], jungle: [WOOD[3], BARK[3], LEAF[3]], acacia: [WOOD[4], BARK[4], LEAF[4]], dark_oak: [WOOD[5], BARK[5], LEAF[5]],
    mangrove: ["773934", "54432a:3a2c1a", "4f8f2e"], cherry: ["e4b3ad", "38222e:25141d", "eab4cb"], pale_oak: ["e4dad8", "584d4b:3e3634", "78807a"], bamboo: ["c4ad52", "7f903a", "5f9c40"], crimson: ["673147", "5c191d:8a1f26", "7a0a0a"], warped: ["2b6963", "3a3a4d:167e86", "167e86"], poplar: ["95897f", "4f3c2a:3a2b1e", "bc5617"],
    azalea: [WOOD[0], BARK[0], "5f7f2e"], flowering_azalea: [WOOD[0], BARK[0], "84766a"]};
  /* what a block is made of, by the words in its name: the first that fits. Bricks need the colour between them too */
  const STUFF = [["cobbled_deepslate", "4d4d50"], ["deepslate", "505052"], ["polished_blackstone", "35303a"], ["blackstone", "2a242a"], ["end_stone", "dee0a4"], ["red_nether_brick", "460709"], ["nether_brick", "2f181c"], ["mud_brick", "89674f"], ["packed_mud", "8e6b50"], ["mud", "3c393d"], ["resin_brick", "c85a1a"], ["resin", "e0681c"],
    ["prismarine", "63988a"], ["purpur", "a97da9"], ["quartz", "ece8e0"], ["red_sandstone", "b5621f"], ["sandstone", "dcd1a0"], ["granite", "99725f"], ["diorite", "bcbcbf"], ["andesite", "868688"], ["tuff", "6c6d66"], ["basalt", "504f55"], ["calcite", "dfe0dc"], ["cinnabar", "95403c"], ["sulfur", "bda95f"], ["packed_ice", "8aabf0"], ["snow_brick", "eef8f8"], ["soulshale", "214e4e"],
    ["oxidized", "52a284"], ["weathered", "6c996e"], ["exposed", "a17e68"], ["copper", "c06c50"], ["iron", "dcdcdc"], ["gold", "f8e03c"], ["amethyst", "8561bf"], ["mossy", "76806a"], ["stone", "7e7e7e"], ["brick", "9c5845"]];
  const PLAIN = { /* name -> [the old number, data] */
    stone: [1], granite: [1, 1], polished_granite: [1, 2], diorite: [1, 3], polished_diorite: [1, 4], andesite: [1, 5], polished_andesite: [1, 6], dirt: [3], coarse_dirt: [3, 1], cobblestone: [4], bedrock: [7], sand: [12], red_sand: [12, 1], gravel: [13], suspicious_sand: [12], suspicious_gravel: [13],
    glass: [20], glass_pane: [102], lapis_block: [22], dispenser: [23], dropper: [158], sandstone: [24], chiseled_sandstone: [24, 1], cut_sandstone: [24, 2], red_sandstone: [179], chiseled_red_sandstone: [179, 1], cut_red_sandstone: [179, 2], note_block: [25], powered_rail: [27], detector_rail: [28], rail: [66], activator_rail: [157], sticky_piston: [29], piston: [33],
    cobweb: [30], grass: [31, 1], short_grass: [31, 1], fern: [31, 2], bush: [31, 1], dead_bush: [32], short_dry_grass: [32], tall_dry_grass: [32], dandelion: [37], golden_dandelion: [37], poppy: [38], blue_orchid: [38, 1], allium: [38, 2], azure_bluet: [38, 3], red_tulip: [38, 4], orange_tulip: [38, 5], white_tulip: [38, 6], pink_tulip: [38, 7], oxeye_daisy: [38, 8],
    brown_mushroom: [39], red_mushroom: [40], gold_block: [41], iron_block: [42], bricks: [45], tnt: [46], bookshelf: [47], chiseled_bookshelf: [47], mossy_cobblestone: [48], obsidian: [49], spawner: [52], trial_spawner: [52], vault: [52], chest: [54], trapped_chest: [54], ender_chest: [130], diamond_block: [57], crafting_table: [58], wheat: [59], farmland: [60],
    furnace: [61], smoker: [61], blast_furnace: [61], snow_block: [80], powder_snow: [80], cactus: [81], clay: [82], sugar_cane: [83], jukebox: [84], netherrack: [87], soul_sand: [88], soul_soil: [88], glowstone: [89], carved_pumpkin: [91, 8], jack_o_lantern: [91], cake: [92], stone_bricks: [98], mossy_stone_bricks: [98, 1], cracked_stone_bricks: [98, 2], chiseled_stone_bricks: [98, 3],
    brown_mushroom_block: [99], red_mushroom_block: [100], mushroom_stem: [99, 10], iron_bars: [101], melon: [103], lily_pad: [111], nether_wart: [115], enchanting_table: [116], brewing_stand: [117], cauldron: [118], water_cauldron: [118], lava_cauldron: [118], powder_snow_cauldron: [118], end_portal: [119], end_gateway: [119], end_portal_frame: [120], end_stone: [121], dragon_egg: [122],
    emerald_block: [133], command_block: [137], repeating_command_block: [210], chain_command_block: [211], beacon: [138], flower_pot: [140], carrots: [141], potatoes: [142], beetroots: [207], redstone_block: [152], hopper: [154], quartz_block: [155], chiseled_quartz_block: [155, 1], smooth_quartz: [155], slime_block: [165], honey_block: [165], prismarine: [168], prismarine_bricks: [168, 1], dark_prismarine: [168, 2],
    sea_lantern: [169], terracotta: [172], coal_block: [173], ice: [79], frosted_ice: [79], packed_ice: [174], blue_ice: [174], end_stone_bricks: [206], purpur_block: [201], end_rod: [198], chorus_plant: [199], chorus_flower: [200], dirt_path: [208], grass_path: [208], magma_block: [213], nether_wart_block: [214], observer: [218], mycelium: [110], daylight_detector: [151],
    light_weighted_pressure_plate: [147], heavy_weighted_pressure_plate: [148], smooth_stone: [43, 8], sunflower: [175], lilac: [175, 1], rose_bush: [175, 4], peony: [175, 5], tall_grass: [175, 2], large_fern: [175, 3], powered_lamp: [124], cut_sandstone_slab: [44, 1], petrified_oak_slab: [126]};
  const NEW = { /* name -> its textures, or [top, side, bottom] */
    sponge: "rough:c4c04a:98902c", wet_sponge: "rough:a8a040:787420", packed_mud: "noise:8e6b50", mud: "noise:3c393d", rooted_dirt: ["rough:90674c:a98a6c"], muddy_mangrove_roots: "rough:463b2e:5a4a34", podzol: ["rough:5a3f1c:7a5a30", "topped:5a3f1c:866043", "dirt:866043"],
    crimson_nylium: ["rough:832020:5a1414", "topped:832020:6f3634", "rough:6f3634:4a1f1e"], warped_nylium: ["rough:2b7265:1f5a50", "topped:2b7265:6f3634", "rough:6f3634:4a1f1e"], warped_wart_block: "rough:167779:0f5c60", shroomlight: "glow:d87030:ffd090",
    bone_block: ["rings:dad6bc:c8c2a4", "pillar:e2dec8"], dried_kelp_block: ["rough:3a4426:28301c", "planks:3a4426"], honeycomb_block: "chisel:e59418", bee_nest: ["rings:c89a48:b4843a", "pillar:cda458"], beehive: ["planks:b8905a", "oven:b08a55"], netherite_block: "metal:443f42", ancient_debris: ["rings:5f4239:4a3028", "rough:5f433b:7a5a50"], crying_obsidian: "rough:20102e:7a20d0", respawn_anchor: ["rough:2a1a40:9020f0", "rough:20102e:4a2a6a"], lodestone: "chisel:93959a",
    gilded_blackstone: "rough:2a242a:b88a2c", amethyst_block: "rough:8561bf:a98ade", budding_amethyst: "rough:8561bf:6a48a4", tinted_glass: "stained:2b262e", copper_block: "metal:c06c50", sculk: "rough:0d1f25:0e4a54", sculk_catalyst: ["rough:0d2a30:12606a", "rough:cfd2b0:1a3a40", "rough:cfd2b0:a8a88a"], dripstone_block: "rough:866b5c:725a4d", moss_block: "rough:596e2d:4a5e24", pale_moss_block: "rough:6b716a:5b615a", raw_iron_block: "rough:a6886b:c8a88a", raw_copper_block: "rough:9a6a50:5a8a6a", raw_gold_block: "rough:dea92e:f4d060",
    ochre_froglight: "lamp:faf5ce:f0d898", verdant_froglight: "lamp:e5f4e4:b8d8b0", pearlescent_froglight: "lamp:f5f0ef:d8b8d8", reinforced_deepslate: ["chisel:50524c", "chisel:666d64"], crafter: ["table:707072", "oven:707072"], barrel: ["rings:86643a:6a4a28", "planks:866440"], loom: ["planks:8e775a", "tools:937757"], cartography_table: ["table:6a5a48", "tools:523522"], fletching_table: ["table:c4b47b", "tools:c0b084"], smithing_table: ["metal:393b47", "tools:3a2428"], target: ["rings:e4b0a8:d8485a", "rings:e4b0a8:d8485a"],
    smooth_basalt: "noise:48484e", basalt: ["rings:515156:45454a", "pillar:49494e"], polished_basalt: ["rings:646468:585860", "pillar:5a5a5e"], calcite: "noise:dfe0dc", red_poplar_leaves: "leaves:992c27", yellow_poplar_leaves: "leaves:d68528", brittle_ice: "stained:91b7fd", potent_sulfur: "rough:d3d061:b5a93c", creaking_heart: ["rings:584d4b:e0782c", "bark:584d4b:e0782c"], test_block: "chisel:b0b0b0", structure_block: "chisel:5a4a5c", jigsaw: "chisel:504654", hay_block: ["rings:c0a020:a88a14", "pillar:c0a020"], bamboo_block: ["rings:c4ad52:8b9a3a", "pillar:7f903a"], stripped_bamboo_block: ["rings:c4ad52:b09a48", "pillar:c4ad52"], infested_deepslate: "noise:505052", heavy_core: "metal:52565c", dried_ghast: "rough:b0a6a6:8a8080"};
  const PLANT = {torchflower: "flower:f09838:5a3a7a", cornflower: "flower:466aeb:2a3a9a", wither_rose: "flower:282420:181410", lily_of_the_valley: "flower:f6f6f6:e8e8e8", pitcher_plant: "flower:7a88c8:9ab0e0", closed_eyeblossom: "flower:6a6466:4a4446", open_eyeblossom: "flower:d8d4d4:f08a20", crimson_fungus: "shroom:a02020", warped_fungus: "shroom:149080", crimson_roots: "blades:8a1a28", warped_roots: "blades:149080", nether_sprouts: "blades:149886", sweet_berry_bush: "leaves:3c6a3a", firefly_bush: "leaves:5a7a3a",
    hanging_roots: "blades:a87c62", azalea_bush: "leaves:5f7f2e", seagrass: "blades:3a8a20", tall_seagrass: "blades:3a8a20", kelp: "blades:57822a", kelp_plant: "vine:57822a", weeping_vines: "vine:8a1414", weeping_vines_plant: "vine:8a1414", twisting_vines: "vine:149080", twisting_vines_plant: "vine:149080", cave_vines: "vine:5a7a2c", cave_vines_plant: "vine:5a7a2c", spore_blossom: "flower:cf609e:f0c0d8", small_dripleaf: "blades:5f7f34", big_dripleaf_stem: "blades:5f7f34", pale_hanging_moss: "vine:747c74", torchflower_crop: "blades:5f9c40", pitcher_crop: "blades:5f9c40", bamboo_sapling: "blades:5f9c40", cactus_flower: "flower:d87098:f0e0a0", mangrove_propagule: "blades:5fa040", sea_pickle: "shroom:6a7a38"};
  const CORAL = {tube: "3058ce", brain: "ce5a9a", bubble: "a418a2", fire: "a3232e", horn: "d8c742"}, ORE = {gold: "f4e04e", iron: "d8af93", coal: "2c2c2c", lapis: "2450b8", diamond: "62e8e4", redstone: "e02020", emerald: "20d860", copper: "d87850", quartz: "e8e0d8"};
  const NONE = /^(air|cave_air|void_air|barrier|light|structure_void|moving_piston|piston_head|redstone_wire|lever|repeater|comparator|tripwire|tripwire_hook|cocoa|(attached_)?(melon|pumpkin)_stem|bubble_column|glow_lichen|sculk_vein|resin_clump|frogspawn|bell|grindstone|pointed_dripstone|icicle|sulfur_spike|shelf_mushroom)$|_button$/;
  const LAMP = /^(torch|wall_torch|soul_torch|soul_wall_torch|copper_torch|copper_wall_torch|lantern|soul_lantern|copper_lantern|glowstone|sea_lantern|shroomlight|jack_o_lantern|fire|soul_fire|lava|end_rod|beacon|conduit|end_portal|end_gateway|nether_portal|magma_block|.*_froglight)$/;
  const FACING = {north: 2, south: 0, west: 1, east: 3}, STAIRS = {east: 0, west: 1, south: 2, north: 3};

  const dye = n => DYES.find(d => n.startsWith(d + "_")), tree = n => Object.keys(TREES).filter(t => n === t || n.startsWith(t + "_")).sort((a, b) => b.length - a.length)[0];
  /* the three textures of a whole block, from its name. Also for stairs, slabs and walls, whose names leave out "_planks", "_block" or an s */
  function skin(n) {
    n = n.replace(/^(waxed|infested)_/, "");
    for (const m of [n, n + "s", n + "_block", n + "_planks"]) {
      if (has(NEW, m)) return typeof NEW[m] === "string" ? all(NEW[m]) : lid(NEW[m][0], NEW[m][1] || NEW[m][0], NEW[m][2]);
      if (has(PLAIN, m)) { const k = make(PLAIN[m][0], PLAIN[m][1] || 0); if (k && k.from) return k.from; }
    }
    const d = dye(n), rest = d && n.slice(d.length + 1);
    if (d) { const i = DYES.indexOf(d); if (rest === "concrete") return all("flat:" + CONCRETE[i]); if (rest === "concrete_powder") return all("rough:" + CONCRETE[i] + ":" + DYE[i]); if (rest === "terracotta") return all("noise:" + CLAY[i]); if (rest === "glazed_terracotta") return all("glazed:" + CONCRETE[i] + ":" + DYE[(i * 7 + 3) % 16]); if (/wool|carpet|bed|banner/.test(rest)) return all("wool:" + DYE[i]); if (rest !== "nether_bricks" && rest !== "sandstone") return all("flat:" + CONCRETE[i]); }
    const bare = n.replace(/^stripped_/, ""), t = tree(bare);
    if (t) {
      const [plank, bark, leaf] = TREES[t], cut = bare !== n, what = bare.slice(t.length + 1), side = cut ? "pillar:" + plank : "bark:" + bark, edge = cut ? plank : bark.split(":")[0];
      if (/^(log|stem)$/.test(what)) return lid("rings:" + plank + ":" + edge, side); if (/^(wood|hyphae)$/.test(what)) return all(side); if (/leaves/.test(what)) return all("leaves:" + leaf); if (what === "roots") return all("bars:54432a");
      if (!/mosaic|block|nylium/.test(what)) return all("planks:" + plank); if (/mosaic/.test(what)) return all("table:" + plank);
    }
    let m = /^(deepslate_|nether_)?(\w+)_ore$/.exec(n); if (m) return all("ore:" + (ORE[m[2]] || "d8d0c0") + ":" + (m[1] === "deepslate_" ? "505052" : m[1] || m[2] === "quartz" ? "6f3634" : "7e7e7e"));
    m = /^(dead_)?(\w+?)_coral/.exec(n); if (m && CORAL[m[2]]) return all("rough:" + (m[1] ? "857e7a:6a6460" : CORAL[m[2]]));
    const s = STUFF.find(q => n.includes(q[0])), c = s ? s[1] : "7e7e7e";
    return all((/bulb/.test(n) ? "lamp:" + c + ":5a3a2a" : /grate/.test(n) ? "bars:" + c : /chiseled/.test(n) ? "chisel:" + c : /cracked/.test(n) ? "cracked:" + c : /mossy/.test(n) ? "mossy:" + c : /tile|cut_/.test(n) ? "tiles:" + c : /pillar/.test(n) ? "pillar:" + c : /bricks?$/.test(n) ? "blocks:" + c : /cobbled|cobblestone/.test(n) ? "cobble:" + c : /polished/.test(n) ? "metal:" + c : /smooth/.test(n) ? "flat:" + c : "noise:" + c));
  }
  const see = (t, box, o) => R(t, Object.assign({box, see: true}, o));
  const axis = (k, p) => { k.axis = p.axis === "x" ? 1 : p.axis === "z" ? 2 : 0; return k; };
  const color = t => t[2].split(":")[1];
  const low = (t, h, o) => see(t, [[0, 0, 0, 16, h, 16]], o);

  return (n, p) => {
    const k = block(n, p); if (!k) return null;
    k.id = n; if (LAMP.test(n) || p.lit === "true" && !/candle/.test(n)) { k.lamp = /soul/.test(n) ? 10 : /^(redstone|magma)/.test(n) ? 7 : 15; if (!/furnace|smoker/.test(n)) k.glow = 1; }
    return k;
  };
  function block(n, p) {
    if (NONE.test(n) || /^potted_/.test(n)) return n.startsWith("potted_") ? make(140, 0) : null;
    const face = FACING[p.facing] || 0, top = p.half === "top" || p.type === "top", wet = {north: p.north, south: p.south, west: p.west, east: p.east};
    const joined = k => { if (k && p.north !== undefined) k.joins = ["north", "south", "east", "west"].map(s => wet[s] !== "false" && wet[s] !== "none"); return k; };
    let m;
    if (n === "water" || n === "lava") { const l = +p.level || 0, k = make(n === "water" ? 9 : 11, n === "water" ? l : 0); return k; }
    if ((m = /^(.+)_stairs$/.exec(n))) return make.stairs(skin(m[1]), (STAIRS[p.facing] || 0) + (top ? 4 : 0), p.shape);
    if ((m = /^(.+)_slab$/.exec(n))) { const t = m[1] === "smooth_stone" || m[1] === "stone" && !p.type ? make(44, 0).from : skin(m[1]); return p.type === "double" ? R(t) : see(t, [top ? [0, 8, 0, 16, 16, 16] : [0, 0, 0, 16, 8, 16]]); }
    if ((m = /^(.+)_fence_gate$/.exec(n))) { const b = [0, 5, 7, 16, 16, 9], s = face & 1; return see(skin(m[1]), (p.open === "true" ? [[0, 5, 7, 2, 16, 15], [14, 5, 7, 16, 16, 15]] : [b]).map(x => turn(x, s ? 1 : 0))); }
    if ((m = /^(.+)_fence$/.exec(n))) return joined(see(skin(m[1]), "fence"));
    if ((m = /^(.+)_wall$/.exec(n))) { const k = joined(see(skin(m[1]), "wall")); k.post = p.up !== "false"; return k; }
    if ((m = /^(.+)_trapdoor$/.exec(n))) return see(all("door:" + color(skin(m[1]))), [p.open === "true" ? turn([0, 0, 0, 16, 16, 3], face) : top ? [0, 13, 0, 16, 16, 16] : [0, 0, 0, 16, 3, 16]]);
    if ((m = /^(.+)_door$/.exec(n))) { const dir = {east: 0, south: 1, west: 2, north: 3}[p.facing] || 0; return see(all("door:" + color(skin(m[1]))), [turn([0, 0, 0, 3, 16, 16], (p.open === "true" ? dir + (p.hinge === "right" ? 3 : 1) : dir) & 3)]); }
    if ((m = /^(.+)_pressure_plate$/.exec(n)) && !PLAIN[n]) return see(skin(m[1]), [[1, 0, 1, 15, 1, 15]]);
    if (/_wall_hanging_sign$|_hanging_sign$/.test(n)) { const t = skin(n.replace(/_(wall_)?hanging_sign$/, "")); return see(t, [turn([1, 0, 7, 15, 10, 9], face & 1), turn([0, 14, 6, 16, 16, 10], face & 1)]); }
    if ((m = /^(.+)_wall_sign$/.exec(n))) return see(skin(m[1]), [turn([0, 4, 0, 16, 12, 2], face)]);
    if (n === "wall_sign") return see(skin("oak_planks"), [turn([0, 4, 0, 16, 12, 2], face)]);
    if (n === "sign" || (m = /^(.+)_sign$/.exec(n))) { const s = Math.round((+p.rotation || 0) / 4) & 1; return see(skin(m ? m[1] : "oak_planks"), [[7, 0, 7, 9, 8, 9], turn([0, 8, 7, 16, 16, 9], s)]); }
    if (/_wall_banner$/.test(n)) return see(skin(n), [turn([1, -14, 0, 15, 14, 1], face)]);
    if (/_banner$/.test(n)) return see(skin(n), [turn([1, 0, 7, 15, 30, 9], Math.round((+p.rotation || 0) / 4) & 1)]);
    if (/_shelf$/.test(n)) return see(skin(n.replace(/_shelf$/, "_planks")), [turn([0, 0, 0, 16, 16, 5], face)]);
    if (n === "straw_bed") return see(all("rough:9a801a:7a6412"), [[0, 0, 0, 16, 4, 16]]);
    if (/_bed$/.test(n)) return see(lid(skin(n)[0], skin(n)[0], "planks:" + WOOD[0]), [[0, 3, 0, 16, 9, 16]]);
    if (/_carpet$/.test(n)) return low(n === "moss_carpet" ? all("rough:596e2d:4a5e24") : n === "pale_moss_carpet" ? all("rough:6b716a:5b615a") : skin(n), 1);
    if (/stained_glass(_pane)?$/.test(n)) { const t = all("stained:" + DYE[DYES.indexOf(dye(n))]); return /pane$/.test(n) ? joined(see(t, "pane", {mix: true})) : R(t, {see: true, mix: true}); }
    if (/^(.*_)?shulker_box$/.test(n)) return R(all("chest:" + (dye(n) ? DYE[DYES.indexOf(dye(n))] : "976797")));
    if (/candle_cake$/.test(n)) return make(92, 0);
    if (/candle$/.test(n)) { const c = dye(n) ? CONCRETE[DYES.indexOf(dye(n))] : "e8c898", q = +p.candles || 1, lit = p.lit === "true"; return see(lid(lit ? "flat:ffe08a" : "flat:" + c, "flat:" + c), [[7, 0, 7, 9, 6, 9], [10, 0, 6, 12, 5, 8], [5, 0, 9, 7, 5, 11], [9, 0, 10, 11, 4, 12]].slice(0, q), {lamp: lit ? q * 3 : 0}); }
    if (/leaves$/.test(n)) return R(skin(n), {see: true, leaf: true});
    if (/_(head|skull)$/.test(n)) { const c = {skeleton: "b8b8b0", wither_skeleton: "262626", zombie: "4a7a3c", creeper: "5ab04a", dragon: "1a161c", piglin: "e0a080"}[n.replace(/_(wall_)?(head|skull)$/, "")] || "a8835f"; return see(all("noise:" + c), [/_wall_/.test(n) ? turn([4, 4, 0, 12, 12, 8], face) : [4, 0, 4, 12, 8, 12]]); }
    if (/^(dead_)?\w+_coral(_fan|_wall_fan)?$/.test(n)) return see([0, 0, 0].map(() => "blades:" + color(skin(n))), "x");
    if (/bars$/.test(n)) return joined(see(all("bars:" + (n === "iron_bars" ? "8a8a8a" : color(skin(n)))), "pane"));
    if (n === "glass_pane") return joined(make(102, 0));
    if (/chain$/.test(n)) { const a = p.axis; return see(all("bars:" + (/copper/.test(n) ? color(skin(n)) : "3c424e")), [a === "x" ? [0, 7, 7, 16, 9, 9] : a === "z" ? [7, 7, 0, 9, 9, 16] : [7, 0, 7, 9, 16, 9]]); }
    if (/lantern$/.test(n) && !/sea_|jack_/.test(n)) { const u = p.hanging === "true" ? 1 : 0, t = lid("metal:4a5262", "glow:" + (/soul/.test(n) ? "2a8a90:a0ffff" : /copper/.test(n) ? "4a9a50:c0ffb0" : "b0703c:ffe090")); return see(t, [[5, u, 5, 11, u + 7, 11], [6, u + 7, 6, 10, u + 9, 10]].concat(u ? [[7, 10, 7, 9, 16, 9]] : [])); }
    if (/torch$/.test(n)) { const w = /wall_/.test(n), red = /redstone/.test(n), c = red ? (p.lit === "false" ? "501010" : "ff4030") : /soul/.test(n) ? "90f8ff" : /copper/.test(n) ? "a0ff90" : "ffe08a"; return see(lid("flat:" + c, "torch:7a5a34:" + c), [w ? turn([7, 3, 1, 9, 13, 3], face) : [7, 0, 7, 9, 10, 9]], {glow: p.lit === "false" ? 0 : 1}); }
    if (/campfire$/.test(n)) return see(lid(p.lit === "true" ? "lava:" + (/soul/.test(n) ? "20a8b0:a0ffff" : "c84808:f8b838") : "bark:4f4a3e", "bark:4f3a22"), [[0, 0, 1, 16, 4, 5], [0, 0, 11, 16, 4, 15], [1, 3, 0, 5, 7, 16], [11, 3, 0, 15, 7, 16]]);
    if (/fire$/.test(n)) return see(all("blades:" + (/soul/.test(n) ? "40d8e0" : "ffa020")), "x", {glow: 1});
    if (/copper_chest$/.test(n)) return see(all("chest:" + color(skin(n))), [[1, 0, 1, 15, 14, 15]]);
    if (/copper_golem_statue$/.test(n)) return see(skin(n), [[4, 0, 5, 12, 8, 11], [3, 8, 4, 13, 14, 12]]);
    if (/lightning_rod$/.test(n)) return see(all("metal:" + color(skin(n.replace("lightning_rod", "copper")))), [[7, 0, 7, 9, 12, 9], [6, 12, 6, 10, 16, 10]]);
    if (/copper_bulb$/.test(n)) return R(p.lit === "true" ? all("lamp:ffd890:" + color(skin(n))) : skin(n));
    if (/copper_grate$/.test(n)) return R(skin(n), {see: true});
    if (n === "ice_crystal") return see(all("blades:a5c3fb"), "x");
    if (/amethyst_(bud|cluster)$/.test(n)) return see(all("blades:a070e0"), "x");
    if (/_sapling$/.test(n)) return make(6, 0);
    if (has(PLANT, n)) return see(all(PLANT[n]), "x");
    switch (n) {
      case "grass_block": return p.snowy === "true" ? R(lid("flat:f2fafa", "topped:f2fafa:866043", "dirt:866043")) : make(2, 0);
      case "ladder": return make(65, {north: 2, south: 3, west: 4, east: 5}[p.facing]);
      case "vine": return make(106, p.south === "true" ? 1 : p.west === "true" ? 2 : p.north === "true" ? 4 : 8);
      case "snow": return make(78, (+p.layers || 1) - 1);
      case "redstone_lamp": return make(p.lit === "true" ? 124 : 123, 0);
      case "nether_portal": return make(90, p.axis === "z" ? 2 : 1);
      case "pumpkin": return R(lid("pillar:d08018", "pillar:d08018"));
      case "anvil": case "chipped_anvil": case "damaged_anvil": return make(145, face & 1 ? 0 : 1);
      case "quartz_pillar": case "purpur_pillar": { const c = n === "quartz_pillar" ? "ece8e0" : "aa80aa"; return axis(R(lid("chisel:" + c, "pillar:" + c)), p); }
      case "end_rod": return make(198, {down: 0, up: 1, north: 2, south: 3, west: 4, east: 5}[p.facing]);
      case "bamboo": return see(all("pillar:6f9a2c"), [[6, 0, 6, 9, 16, 9]]);
      case "mangrove_roots": return R(all("bars:54432a"), {see: true});
      case "azalea": case "flowering_azalea": return see(skin(n + "_leaves"), [[0, 5, 0, 16, 16, 16], [7, 0, 7, 9, 5, 9]], {leaf: true});
      case "big_dripleaf": return see(all("noise:6f9138"), [[0, 11, 0, 16, 15, 16]]);
      case "pink_petals": case "wildflowers": case "leaf_litter": return low(all("vine:" + (n === "pink_petals" ? "f0b0d0" : n === "wildflowers" ? "e8d060" : "8a5a34")), 1, {thin: true});
      case "scaffolding": return see(lid("table:c8a858", "bars:c8a858"), [[0, 14, 0, 16, 16, 16], [0, 0, 0, 2, 14, 2], [14, 0, 0, 16, 14, 2], [0, 0, 14, 2, 14, 16], [14, 0, 14, 16, 14, 16]]);
      case "composter": return see(lid("dirt:5a3f24", "planks:7a5230"), [[0, 0, 0, 16, 16, 16]]);
      case "lectern": return see(lid("books:" + WOOD[0], "planks:" + WOOD[0]), [[0, 0, 0, 16, 2, 16], [4, 2, 4, 12, 13, 12], [0, 13, 1, 16, 16, 15]]);
      case "stonecutter": return low(lid("tools:8a8a8a", "noise:8a8580"), 9);
      case "conduit": return see(all("chisel:a08c70"), [[5, 5, 5, 11, 11, 11]]);
      case "turtle_egg": case "sniffer_egg": return see(all(n === "turtle_egg" ? "rough:e4e0c4:b0b890" : "rough:8a3a30:4a8a5a"), [n === "turtle_egg" ? [5, 0, 4, 10, 7, 9] : [1, 0, 2, 15, 16, 14]]);
      case "decorated_pot": return see(all("noise:8a4a36"), [[1, 0, 1, 15, 16, 15], [4, 16, 4, 12, 20, 12]]);
      case "heavy_core": return see(skin(n), [[4, 0, 4, 12, 8, 12]]);
      case "dried_ghast": return see(skin(n), [[3, 0, 3, 13, 10, 13]]);
      case "sculk_sensor": case "calibrated_sculk_sensor": case "sculk_shrieker": return low(lid("rough:0d3a44:20a0a8", n === "sculk_shrieker" ? "rough:cfd2b0:1a3a40" : "rough:0d2a30:12606a"), 8);
      case "respawn_anchor": case "tinted_glass": { const k = R(skin(n)); if (n === "tinted_glass") Object.assign(k, {see: true, mix: true, full: false}); return k; }
      case "honey_block": return R(all("stained:f0a020"), {see: true, mix: true});
    }
    if (has(PLAIN, n)) return joined(make(PLAIN[n][0], PLAIN[n][1] || 0));
    return p.axis ? axis(R(skin(n)), p) : R(skin(n));
  }
};
