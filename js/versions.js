/* ============================================================
   EAGLERCRAFT NEXUS: the versions the launcher plays.
   The game files are Feather Launcher's own copies on GitHub Pages. They have to open from the same address as Nexus:
   that way they share its browser storage, which is how the Locker's username, skin and cape reach the game (js/skins.js).
   On github.io they already do. Anywhere else (eaglercraftnexus.pages.dev) functions/[[path]].js passes them through
   under Nexus's own address, so build every game address from GH and never write github.io in one. Opened on this
   computer (localhost or a file) there is no such function, so the games come from github.io without the sync.

   VERSION_GROUPS: one card on the Versions page each. A card with more than one version gets a dropdown.
   Each version: id, name, img (card art in images/versions/), builds (label "WASM" / "JS" / "", url, size in bytes
   for the download bar), syncs: what of the Locker profile the game picks up ("full" = name, skin and cape, "name" = name only,
   "none" = not yet: these ports keep the profile in their own file system, see README), note: something to know before playing,
   noCape: it takes the name and skin, but never draws a custom cape (seen in a world). noJoin: it can't open a server by itself.
   packs: it can play with data packs (js/mods.js): mc: the Minecraft version to look for on Modrinth, format: its data pack format,
   data: its DataVersion (the last two are in version.json in the game's assets.epk). The rest is for js/modgame.js:
   folder: where the pack goes in a world's files (* is the world), as a .zip or as loose files. With none, the pack is merged into
   the game's data, and FIX there goes with that exact game file, so it needs a new entry when the game is replaced.
   db: the databases the worlds are in, if it isn't the usual one. stored: its zip can't be compressed.
   first: where an empty pack goes, before it (1.16.5). list: the file that lists the packs (1.21.11).
   lua: it can load Lua mods: where it keeps them, see js/luamods.js. live: it can load Java mods, see js/javamods.js.
   CLIENTS: the same, for the modded clients (Modded on the Versions page).
   ============================================================ */
(function () {
  const LOCAL = !/^https?:$/.test(location.protocol) || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const GH = LOCAL ? "https://eaglercraftlaunchers.github.io/" : location.origin + "/";
  const FL = GH + "featherlauncher/clients/";
  const V1 = GH + "featherlauncher-versions1/";
  const V2 = GH + "featherlauncher-versions2/";
  const V3 = GH + "featherlauncher-versions3/";
  const V4 = GH + "featherlauncher-versions4/";
  const X = GH + "featherlauncher-clientextras/";
  const CR = X + "chromium-26.2/";
  const v = (id, name, img, builds, extra) => Object.assign({id, name, img: "images/versions/" + img + ".webp", builds, syncs: "full"}, extra || {});
  const b = (label, url, size) => ({label, url, size});

  /* 1.18.2 is stored gzipped in five parts next to each build's page */
  const GAME5 = ["game-0.bin", "game-1.bin", "game-2.bin", "game-3.bin", "game-4.bin"];

  /* 26.4.1's files. Its sounds.epk isn't listed: the game gets that itself once it's running */
  const GAME2641 = ["classes.wasm.gz.bin", "mesh-worker.wasm.gz.bin", "server-worker.wasm.gz.bin", "assets.epk", "classes.wasm-runtime.js", "worker-bootstrap.js", "epk-store.js", "epk-index.js", "eagler-account.js", "srv-resolver.js", "zeus-runtime.js"];

  /* 1.17.1's files, without its sounds.epk for the same reason */
  const GAME1171 = ["classes.js", "classes.wasm", "assets.epk", "data.epk", "eagler-join.js", "eagler-account.js", "srv-resolver.js"];

  window.NEXUS_GAME_HOST = GH;
  window.VERSION_GROUPS = [
    {id: "26", label: "26", items: [
      v("26.4.1", "Eaglercraft 26.4.1", "26-4", [Object.assign(b("WASM", V3 + "26.4.1-wasm/index.html", 51018309), {files: GAME2641})], {tag: "Newest", note: "Made by q13x", packs: {mc: "26.4.1", format: 129, data: 5141}, lua: {db: "worlds_26_4", folders: true}}),
      v("26.4", "Eaglercraft 26.4", "26-4", [b("WASM", V1 + "26.4-wasm/index.html", 81972333)], {packs: {mc: "26.4", format: 129, data: 5136}, lua: {db: "worlds"}}),
      v("26.3", "Eaglercraft 26.3", "26-3", [b("", FL + "26.3/index.html", 77840072)], {packs: {mc: "26.3", format: 121, data: 5023}, lua: {db: "worlds"}}),
      v("26.2", "Eaglercraft 26.2", "26-2", [b("", FL + "26.2/index.html", 76803445)], {packs: {mc: "26.2", format: 107, data: 4903}, lua: {db: "worlds"}}),
      v("26.1.2", "Eaglercraft 26.1.2", "26-2", [b("WASM", V1 + "26.1.2-wasm/index.html", 12980148)], {syncs: "none", note: "Needs WebGPU", noJoin: true})
    ]},
    {id: "1.21", label: "1.21", items: [
      v("1.21.11", "Eaglercraft 1.21.11", "1-21-11", [b("WASM", FL + "1.21.11-wasm/index.html", 48845084), b("JS", FL + "1.21.11-js/index.html", 36927625)], {packs: {mc: "1.21.11", format: 94, data: 4671, folder: ["datapacks/nexus.zip", "datapacks/nexus"], list: "datapacks/manifest.json"}})
    ]},
    {id: "1.20", label: "1.20", items: [
      v("1.20.6", "EaglercraftX 1.20.6", "1-20-6", [b("WASM", X + "1.20.6-wasm/index.html", 55586111)], {syncs: "none", packs: {mc: "1.20.6", format: 41, data: 3839, folder: "*/datapacks/nexus", db: ["_net_eymenwsmc_eaglercraft_v1_20_internal_PlatformFilesystem_1_20_6_"]}})
    ]},
    /* 1.19.4 U1: the JS build is stored gzipped in two parts */
    {id: "1.19", label: "1.19", items: [
      v("1.19.4", "EaglercraftX 1.19.4", "1-19-4", [b("WASM", V3 + "1.19.4-u1-wasm/index.html", 83942150), Object.assign(b("JS", V3 + "1.19.4-u1-js/index.html", 60605909), {files: ["game-0.bin", "game-1.bin"]})], {packs: {mc: "1.19.4", format: 12, data: 3337, folder: "java-game-v1/files/minecraft/saves/*/datapacks/nexus.zip", db: ["_net_norshare_eaglercraft_1.19.4_"], stored: true}})
    ]},
    {id: "1.18", label: "1.18", items: [
      v("1.18.2", "Eaglercraft 1.18.2", "1-18-2", [Object.assign(b("WASM", V3 + "1.18.2-wasm/index.html", 200458159), {files: GAME5}), Object.assign(b("JS", V3 + "1.18.2-js/index.html", 218237148), {files: GAME5})], {note: "Big download", noCape: true, packs: {mc: "1.18.2", format: 9, data: 2975, folder: "*/datapacks/nexus.zip", db: ["_net_lax1dude_eaglercraft_v1_8_internal_PlatformFilesystem_1_18_2_"]}})
    ]},
    {id: "1.17", label: "1.17", items: [
      v("1.17.1", "Eaglercraft 1.17.1", "1-17-1", [Object.assign(b("WASM", V4 + "1.17.1-wasm/index.html", 99599619), {files: GAME1171})], {note: "Made by q13x", noJoin: true, packs: {mc: "1.17.1", format: 7, data: 2730, folder: "saves/*/datapacks/nexus.zip", db: ["_net_lax1dude_eaglercraft_v1_8_internal_PlatformFilesystem_1_17_1_"]}})
    ]},
    {id: "1.16", label: "1.16", items: [
      v("1.16.5", "EaglercraftX 1.16.5", "1-16-5", [b("JS", V2 + "1.16.5/index.html", 39966220)], {syncs: "none", packs: {mc: "1.16.5", format: 6, data: 2586, folder: "saves/*/datapacks/nexus", first: "saves/*/datapacks/a-nexus"}}),
      /* Chromium Client's 1.16.1. It's plain Minecraft, so it's here and not with the clients */
      v("1.16.1", "Eaglercraft 1.16.1", "1-16-5", [Object.assign(b("WASM", X + "chromium-1.16.1-wasm/index.html", 71788820), {files: ["chromium-0.bin", "chromium-1.bin"]})], {note: "Made by Chromium Client", packs: {mc: "1.16.1", format: 5, data: 2567, folder: "saves/*/datapacks/nexus.zip"}})
    ]},
    {id: "1.15", label: "1.15", items: [
      v("1.15.2", "EaglercraftX 1.15.2", "1-15-2", [b("WASM", V1 + "1.15.2-wasm/index.html", 41015636), b("JS", V2 + "1.15.2/index.html", 38699114)], {syncs: "none", packs: {mc: "1.15.2", format: 5, data: 2230, folder: ["worlds/*/datapacks-nexus.zip", "worlds/*/datapacks/nexus.zip"], db: ["_net_lax1dude_eaglercraft_v1_8_internal_PlatformFilesystem_1_8_8_", "_net_lax1dude_eaglercraft_v1_8_internal_PlatformFilesystem_1_12_2_"]}})
    ]},
    {id: "1.14", label: "1.14", items: [
      /* 1.14.4 keeps its name in its own options file and never saves custom skins */
      v("1.14.4", "EaglercraftX 1.14.4", "1-14-4", [b("WASM", V1 + "1.14.4-wasm/index.html", 36010201)], {syncs: "none", packs: {mc: "1.14.4", format: 4, data: 1976, folder: "*/datapacks/nexus"}})
    ]},
    {id: "1.13", label: "1.13", items: [
      v("1.13.2", "EaglercraftX 1.13.2", "1-13-2", [b("WASM", V1 + "1.13.2-wasm/index.html", 46508946)], {packs: {mc: "1.13.2", format: 4, data: 1631, folder: "worlds/*/datapacks/nexus"}})
    ]},
    {id: "1.12", label: "1.12", items: [
      v("1.12.2", "Eaglercraft 1.12.2", "1-12-2", [b("WASM", FL + "1.12.2-wasm/index.html", 23308600), b("JS", FL + "1.12.2-js/index.html", 44291911)])
    ]},
    {id: "1.11", label: "1.11", items: [
      v("1.11.2", "Eaglercraft 1.11.2", "1-11-2", [Object.assign(b("WASM", V3 + "1.11.2-wasm/index.html", 17407054), {files: ["game-0.bin"]}), Object.assign(b("JS", V3 + "1.11.2-js/index.html", 16126931), {files: ["game-0.bin"]})], {note: "Made by q13x"})
    ]},
    {id: "1.10", label: "1.10", items: [
      v("1.10.2", "Eaglercraft 1.10.2", "1-10-2", [Object.assign(b("WASM", V3 + "1.10.2-wasm/index.html", 16132370), {files: ["game-0.bin"]}), Object.assign(b("JS", V3 + "1.10.2-js/index.html", 14893373), {files: ["game-0.bin"]})], {note: "Made by q13x"})
    ]},
    {id: "1.9", label: "1.9", items: [
      /* WASM keeps its own profile ("_net_norshare_eaglercraft_1.9.4_"); JS shares 1.8.8's ("_eaglercraftX"). Both checked in the game. */
      v("1.9.4", "EaglercraftX 1.9.4", "1-9-4", [b("WASM", V1 + "1.9.4-wasm/index.html", 14065886), b("JS", V2 + "1.9.4/index.html", 17838920)])
    ]},
    {id: "1.8", label: "1.8", items: [
      v("1.8.8", "EaglercraftX 1.8.8", "1-8-8", [b("WASM", FL + "1.8.8-wasm/index.html", 17066382), b("JS", FL + "1.8.8-js/index.html", 36243461)], {tag: "Popular"})
    ]}
  ];
  /* The modded clients: one card each, like VERSION_GROUPS, in this order: the newest Minecraft version first, then the most popular. A client with more
     than one version gets a dropdown, and its first version is the one it starts on.
     c(id, name, version, art in images/clients/, label, url, size, extra). ids are Feather Launcher's.
     files: the game's other files, for one that isn't a single page. They're saved with it (js/games.js); size counts them. */
  const c = (id, name, ver, img, label, url, size, extra) => {
    const {files, ...more} = extra || {};
    return Object.assign({id, name, ver, img: "images/clients/" + img + ".webp", builds: [Object.assign(b(label, url, size), files && {files})], syncs: "full"}, more);
  };
  window.CLIENTS = [
    {id: "dylan", label: "Dylan Client", items: [c("dylan", "Dylan Client", "26.3", "dylan", "WASM", FL + "dylan-26.3/index.html", 88345987, {note: "Needs WebGPU"})]},
    {id: "opus", label: "Opus Client", items: [c("opus", "Opus Client", "26.2", "opus", "WASM", X + "opus-26.2/index.html", 138349219, {files: ["opus-0.bin", "opus-1.bin", "opus-2.bin"]})]},
    /* Chromium: one card on each Minecraft version's page. The 26.2 Launcher is a page of its own where the player picks mods; it
       opens the Standard or Shaders game, so those games are downloaded there and not saved with it. */
    {id: "chromium", label: "Chromium Client", items: [
      c("chromium", "Chromium Launcher", "26.2 · Launcher", "chromium", "WASM", CR + "Chromium%20Launcher.html", 2394838, {files: ["presets-info.js"]}),
      c("chromium-standard", "Chromium Standard", "26.2 · Standard", "chromium", "WASM", CR + "Chromium-Client-vanilla.html", 105605615, {files: ["Chromium-Client-vanilla.html.0", "Chromium-Client-vanilla-20261109-0.bin", "Chromium-Client-vanilla-20261109-1.bin"]}),
      c("chromium-shaders", "Chromium Shaders", "26.2 · Shaders", "chromium", "WASM", CR + "Chromium-Client-shaders.html", 103108481, {files: ["Chromium-Client-shaders.html.0", "Chromium-Client-shaders-20261109-0.bin", "Chromium-Client-shaders-20261109-1.bin"]}),
      c("chromium-rust", "Chromium Rust", "26.2 · Rust", "chromium", "WASM", V3 + "chromium-26.2-rust/index.html", 92493227, {files: ["chromium-0.bin", "chromium-1.bin"]}),
      c("chromium-live-mods", "Chromium Live Mods", "26.2 · Live Mods", "chromium", "WASM", V3 + "chromium-26.2-live-mods/index.html", 72094641, {files: ["chromium-0.bin", "chromium-1.bin"], live: {db: "worlds", mc: "26.2"}}),
      c("chromium-26.3", "Chromium 26.3", "26.3", "chromium", "WASM", X + "chromium-26.3-wasm/index.html", 75468543, {files: ["chromium-0.bin", "chromium-1.bin"]})
    ]},
    {id: "lunar", label: "Lunar", items: [c("lunar", "Lunar", "26.2", "lunar", "WASM", V1 + "lunar-26.2/index.html", 45262706)]},
    {id: "oneclient", label: "OneClient", items: [c("oneclient", "OneClient", "26.2", "oneclient", "WASM", V1 + "oneclient-26.2/index.html", 146406141, {files: ["parts/oneclient-0.txt", "parts/oneclient-1.txt", "parts/oneclient-2.txt", "parts/oneclient-3.txt", "parts/oneclient-4.txt"]})]},
    {id: "dawn", label: "Dawn", items: [c("dawn", "Dawn", "26.2", "dawn", "WASM", V1 + "dawn-26.2/index.html", 70478939)]},
    /* EaglercraftX 1.14.4 clients save the name and the number of a built-in skin, never a custom skin, so only the name
       can be handed over (scripts/add-profile-sync-114.py in the featherlauncher repo) */
    {id: "eb-1.14.4", label: "EB Client", items: [c("eb-1.14.4", "EB Client 1.14.4", "1.14.4", "eb", "WASM", FL + "eb-1.14.4-wasm/index.html", 36161063, {syncs: "name"})]},
    {id: "solix", label: "SolixClient", items: [c("solix", "SolixClient", "1.14.4", "solix", "WASM", V1 + "solix-1.14.4-wasm/index.html", 38780936, {syncs: "name"})]},
    {id: "chromium-1.12", label: "Chromium Client", items: [c("chromium-1.12.2", "Chromium 1.12.2", "1.12.2", "chromium", "JS", X + "chromium-1.12.2-js/index.html", 20068608, {files: ["chromium-0.bin"]})]},
    {id: "tuff", label: "Tuff Client", items: [
      c("tuff", "Tuff Client", "1.12.2", "tuff", "WASM", FL + "tuff-1.12.2-wasm/index.html", 33998416),
      c("tuff-beta", "Tuff Client Beta", "Beta · 1.12.2", "tuff", "WASM", FL + "tuff-beta-1.12.2-wasm/index.html", 30872063)
    ]},
    {id: "pixel", label: "Pixel Client", items: [c("pixel", "Pixel Client", "1.12.2", "pixel", "WASM", FL + "pixel-1.12.2-wasm/index.html", 26494544)]},
    {id: "modern", label: "Modern Client", items: [c("modern", "Modern Client", "1.12.2", "modern", "WASM", FL + "modern-1.12.2-wasm/index.html", 44921378, {files: ["assets.epk", "classes.wasm", "classes.wasm-deobfuscator.wasm", "classes.wasm.teadbg", "eagruntime.js", "loader.js", "loader.wasm", "crashLogo.png", "favicon.png", "pressAnyKey.png", "splash.png"]})]},
    {id: "chromium-1.8", label: "Chromium Client", items: [c("chromium-1.8.8", "Chromium 1.8.8", "1.8.8", "chromium", "", "", 0, {builds: [
      {label: "WASM", url: X + "chromium-1.8.8-wasm/index.html", size: 13496114, files: ["chromium-0.bin"]},
      {label: "JS", url: X + "chromium-1.8.8-js/index.html", size: 12909046, files: ["chromium-0.bin"]}]})]},
    /* Lunar 1.8.8 is xXJ0NXx's port (its main menu says so); 26.2's is the Chromium Client team's */
    {id: "lunar-1.8", label: "Lunar", items: [c("lunar-1.8.8", "Lunar 1.8.8", "1.8.8", "lunar", "", "", 0, {note: "Made by xXJ0NXx", builds: [
      {label: "WASM", url: V4 + "lunar-1.8.8-wasm/index.html", size: 30368998, files: ["game-0.bin"]},
      {label: "JS", url: V4 + "lunar-1.8.8-js/index.html", size: 31339834, files: ["game-0.bin"]}]})]},
    {id: "resent", label: "Resent Client", items: [c("resent", "Resent Client", "1.8.8", "resent", "WASM", FL + "resent-1.8.8-wasm/index.html", 16153391)]},
    {id: "astra", label: "Astra Client", items: [
      c("astra", "Astra Client", "1.8.8", "astra", "WASM", V2 + "astra-1.8.8-wasm/index.html", 50763239),
      c("astra-2", "Astra Client 2", "Astra 2 · 1.8.8", "astra", "WASM", FL + "astra2-1.8.8-wasm/index.html", 32772026)
    ]},
    {id: "shadow", label: "Shadow Client", items: [c("shadow", "Shadow Client", "1.8.8", "shadow", "JS", FL + "shadow-1.8.8-js/index.html", 74262213)]},
    {id: "eb", label: "EB Client", items: [c("eb", "EB Client 1.8.8", "1.8.8", "eb", "WASM", FL + "eb-1.8.8-wasm/index.html", 18073755)]}
  ];
  /* every version and client. ver: the Minecraft version to show; short: what to call it in a sentence; client: the
     client's name (only clients have it) */
  window.ALL_VERSIONS = [].concat(
    ...window.VERSION_GROUPS.map(g => g.items.map(it => Object.assign(it, {group: g.id, ver: it.id, short: it.id}))),
    ...window.CLIENTS.map(g => g.items.map(it => Object.assign(it, {group: g.id, client: g.label, short: it.name}))));
  const MOVED = {"chromium-1.16.1": "1.16.1"}; /* ids people may have saved from before a version moved */
  window.findVersion = id => window.ALL_VERSIONS.find(x => x.id === (MOVED[id] || id)) || null;
})();
