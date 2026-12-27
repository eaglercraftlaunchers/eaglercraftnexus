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
   "none" = not yet: these ports keep the profile in their own file system, see README).
   Custom clients get their own list later (CLIENTS, empty for now).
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
  window.CLIENTS = [];
  window.ALL_VERSIONS = [].concat(...window.VERSION_GROUPS.map(g => g.items.map(it => Object.assign(it, {group: g.id}))));
  window.findVersion = id => window.ALL_VERSIONS.find(x => x.id === id) || null;
})();
