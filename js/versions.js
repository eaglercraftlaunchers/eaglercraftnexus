/* ============================================================
   EAGLERCRAFT NEXUS: the versions the launcher plays.
   The game files are Feather Launcher's own copies on GitHub Pages. They have to open from the same address as Nexus:
   that way they share its browser storage, which is how the Locker's username and skin reach the game (js/skins.js).
   On github.io they already do. Anywhere else (eaglercraftnexus.pages.dev) functions/[[path]].js passes them through
   under Nexus's own address, so build every game address from GH and never write github.io in one. Opened on this
   computer (localhost or a file) there is no such function, so the games come from github.io without the sync.

   VERSION_GROUPS: one card on the Versions page each. A card with more than one version gets a dropdown.
   Each version: id, name, img (card art in images/versions/), builds (label "WASM" / "JS" / "", url, size in bytes
   for the download bar), syncs: what of the Locker profile the game picks up ("full" = name + skin, "name" = name only,
   "none" = not yet: these ports keep the profile in their own file system, see README), note: something to know before playing.
   CLIENTS: the same, for the modded clients (Modded on the Versions page).
   ============================================================ */
(function () {
  const LOCAL = !/^https?:$/.test(location.protocol) || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const GH = LOCAL ? "https://eaglercraftlaunchers.github.io/" : location.origin + "/";
  const FL = GH + "featherlauncher/clients/";
  const V1 = GH + "featherlauncher-versions1/";
  const V2 = GH + "featherlauncher-versions2/";
  const X = GH + "featherlauncher-clientextras/";
  const v = (id, name, img, builds, extra) => Object.assign({id, name, img: "images/versions/" + img + ".webp", builds, syncs: "full"}, extra || {});
  const b = (label, url, size) => ({label, url, size});

  window.NEXUS_GAME_HOST = GH;
  window.VERSION_GROUPS = [
    {id: "26", label: "26", items: [
      v("26.4", "Eaglercraft 26.4", "26-4", [b("WASM", V1 + "26.4-wasm/index.html", 81972333)], {tag: "Newest"}),
      v("26.3", "Eaglercraft 26.3", "26-3", [b("", FL + "26.3/index.html", 77840072)]),
      v("26.2", "Eaglercraft 26.2", "26-2", [b("", FL + "26.2/index.html", 76803445)]),
      v("26.1.2", "Eaglercraft 26.1.2", "26-2", [b("WASM", V1 + "26.1.2-wasm/index.html", 12980148)], {syncs: "none", note: "Needs WebGPU"})
    ]},
    {id: "1.21", label: "1.21", items: [
      v("1.21.11", "Eaglercraft 1.21.11", "1-21-11", [b("WASM", FL + "1.21.11-wasm/index.html", 48845084), b("JS", FL + "1.21.11-js/index.html", 36927625)])
    ]},
    {id: "1.20", label: "1.20", items: [
      v("1.20.6", "EaglercraftX 1.20.6", "1-20-6", [b("WASM", X + "1.20.6-wasm/index.html", 55586111)], {syncs: "none"})
    ]},
    {id: "1.19", label: "1.19", items: [
      v("1.19.4", "EaglercraftX 1.19.4", "1-19-4", [b("WASM", V1 + "1.19.4-wasm/index.html", 72011772), b("JS", V2 + "1.19.4/index.html", 48245965)], {syncs: "none"})
    ]},
    {id: "1.16", label: "1.16", items: [
      v("1.16.5", "EaglercraftX 1.16.5", "1-16-5", [b("JS", V2 + "1.16.5/index.html", 39966220)], {syncs: "none"})
    ]},
    {id: "1.15", label: "1.15", items: [
      v("1.15.2", "EaglercraftX 1.15.2", "1-15-2", [b("WASM", V1 + "1.15.2-wasm/index.html", 41015636), b("JS", V2 + "1.15.2/index.html", 38699114)], {syncs: "none"})
    ]},
    {id: "1.14", label: "1.14", items: [
      /* 1.14.4 keeps its name in its own options file and never saves custom skins */
      v("1.14.4", "EaglercraftX 1.14.4", "1-14-4", [b("WASM", V1 + "1.14.4-wasm/index.html", 36010201)], {syncs: "none"})
    ]},
    {id: "1.13", label: "1.13", items: [
      v("1.13.2", "EaglercraftX 1.13.2", "1-13-2", [b("WASM", V1 + "1.13.2-wasm/index.html", 46508946)])
    ]},
    {id: "1.12", label: "1.12", items: [
      v("1.12.2", "Eaglercraft 1.12.2", "1-12-2", [b("WASM", FL + "1.12.2-wasm/index.html", 23308600), b("JS", FL + "1.12.2-js/index.html", 44291911)])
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
    {id: "lunar", label: "Lunar", items: [c("lunar", "Lunar", "26.2", "lunar", "WASM", V1 + "lunar-26.2/index.html", 45262706)]},
    {id: "oneclient", label: "OneClient", items: [c("oneclient", "OneClient", "26.2", "oneclient", "WASM", V1 + "oneclient-26.2/index.html", 146406141, {files: ["parts/oneclient-0.txt", "parts/oneclient-1.txt", "parts/oneclient-2.txt", "parts/oneclient-3.txt", "parts/oneclient-4.txt"]})]},
    {id: "dawn", label: "Dawn", items: [c("dawn", "Dawn", "26.2", "dawn", "WASM", V1 + "dawn-26.2/index.html", 70478939)]},
    {id: "solix", label: "SolixClient", items: [c("solix", "SolixClient", "1.14.4", "solix", "WASM", V1 + "solix-1.14.4-wasm/index.html", 38780936, {syncs: "name"})]},
    {id: "tuff", label: "Tuff Client", items: [
      c("tuff", "Tuff Client", "1.12.2", "tuff", "WASM", FL + "tuff-1.12.2-wasm/index.html", 33998416),
      c("tuff-beta", "Tuff Client Beta", "Beta · 1.12.2", "tuff", "WASM", FL + "tuff-beta-1.12.2-wasm/index.html", 30872063)
    ]},
    {id: "pixel", label: "Pixel Client", items: [c("pixel", "Pixel Client", "1.12.2", "pixel", "WASM", FL + "pixel-1.12.2-wasm/index.html", 26494544)]},
    {id: "modern", label: "Modern Client", items: [c("modern", "Modern Client", "1.12.2", "modern", "WASM", FL + "modern-1.12.2-wasm/index.html", 44921378, {files: ["assets.epk", "classes.wasm", "classes.wasm-deobfuscator.wasm", "classes.wasm.teadbg", "eagruntime.js", "loader.js", "loader.wasm", "crashLogo.png", "favicon.png", "pressAnyKey.png", "splash.png"]})]},
    {id: "resent", label: "Resent Client", items: [c("resent", "Resent Client", "1.8.8", "resent", "WASM", FL + "resent-1.8.8-wasm/index.html", 16153391)]},
    {id: "astra", label: "Astra Client", items: [
      c("astra", "Astra Client", "1.8.8", "astra", "WASM", V2 + "astra-1.8.8-wasm/index.html", 50763239),
      c("astra-2", "Astra Client 2", "Astra 2 · 1.8.8", "astra", "WASM", FL + "astra2-1.8.8-wasm/index.html", 32772026)
    ]},
    {id: "shadow", label: "Shadow Client", items: [c("shadow", "Shadow Client", "1.8.8", "shadow", "JS", FL + "shadow-1.8.8-js/index.html", 74262213)]},
    /* EaglercraftX 1.14.4 clients save the name and the number of a built-in skin, never a custom skin, so only the name
       can be handed over (scripts/add-profile-sync-114.py in the featherlauncher repo). EB starts on 1.8.8 for that reason. */
    {id: "eb", label: "EB Client", items: [
      c("eb", "EB Client 1.8.8", "1.8.8", "eb", "WASM", FL + "eb-1.8.8-wasm/index.html", 18073755),
      c("eb-1.14.4", "EB Client 1.14.4", "1.14.4", "eb", "WASM", FL + "eb-1.14.4-wasm/index.html", 36161063, {syncs: "name"})
    ]}
  ];
  /* every version and client. ver: the Minecraft version to show; short: what to call it in a sentence; client: the
     client's name (only clients have it) */
  window.ALL_VERSIONS = [].concat(
    ...window.VERSION_GROUPS.map(g => g.items.map(it => Object.assign(it, {group: g.id, ver: it.id, short: it.id}))),
    ...window.CLIENTS.map(g => g.items.map(it => Object.assign(it, {group: g.id, client: g.label, short: it.name}))));
  window.findVersion = id => window.ALL_VERSIONS.find(x => x.id === id) || null;
})();
