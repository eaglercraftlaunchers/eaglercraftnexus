/* ============================================================
   EAGLERCRAFT NEXUS: what friends are playing, joining them, and inviting them (window.NActivity).
   js/ingame.js, inside the game, says which server or world this player is in. Here that's shared with friends, and
   theirs is read. js/app.js (Friends panel) and js/relay.js (chat) show it.

   nexusactivity/<uid> = {to, game, build, at, addr, world, relay, code, t}, only there while the player is online:
   - to: the uids that can read it: people who are friends both ways. The rules let nobody else read it.
   - game, build: the version's id and build in js/versions.js. Empty when no game is open.
   - at: "menu", "server" (addr: its address), "world" (world: its name; relay and code: how to join it, only while it's
     open to LAN and not set to Hidden) or "guest" (in someone else's world). Empty when no game is open.
   - t: when it was last written. It's written again every 4 minutes, so one older than 9 minutes means offline.
   An invite is only a time in the friend's nexusinbox (F.invite in js/friends.js); where to go is read from here.

   Settings > Privacy decides what's shared (localStorage "nexus.activity"): "game", "online" (only that they're online)
   or "off" (looks offline).

   Cost: 1 write when something changes and every 4 minutes; reading is 1 read for each online friend every minute, only
   while the friends list or a chat is on screen.
   ============================================================ */
(function () {
  const MODE = "nexus.activity", BEAT = 4 * 60000, GONE = 9 * 60000, LOOK = 60000;
  const F = NFriends, {ROOT, call, commit, doc, str, now, row, user} = F.db;
  const esc = v => N.esc(v), $ = s => document.querySelector(s);
  const mode = () => { try { const m = localStorage.getItem(MODE); return m === "online" || m === "off" ? m : "game"; } catch (e) { return "game"; } };
  const ready = () => !!user() && F.state === "ready";

  /* ---------- where this player is ---------- */
  const reports = new Map();   /* what each open game says: {at, addr, world, relay, code, path, seen} */
  let bc = null;
  try { bc = new BroadcastChannel("nexus-game"); } catch (e) {}
  if (bc) bc.onmessage = e => {
    const m = e.data; if (!m || !m.key) return;
    if (m.at === "gone") reports.delete(m.key); else reports.set(m.key, Object.assign({}, m, {seen: Date.now()}));
    changed();
  };
  /* ask the open games again; one that doesn't answer has been closed */
  function ask() {
    if (!bc) return;
    const t = Date.now(); bc.postMessage({ask: 1});
    setTimeout(() => { let gone = false; for (const [k, r] of reports) if (r.seen < t) { reports.delete(k); gone = true; } if (gone) changed(); }, 2000);
  }
  const paths = new Map();
  for (const v of ALL_VERSIONS) for (const b of v.builds) paths.set(decodeURIComponent(new URL(b.url).pathname), {game: v.id, build: b.label});
  const byPath = p => { try { return paths.get(decodeURIComponent(p).replace(/^\/games\//, "/")); } catch (e) { return null; } };
  /* an address friends can use; "" for one that only works on this device or network */
  function shareable(a) {
    try {
      const u = new URL(a), h = u.hostname;
      if (!/^wss?:$/.test(u.protocol) || u.username || u.password || a.length > 200) return "";
      if (/^(localhost|.*\.local|127\..*|10\..*|192\.168\..*|172\.(1[6-9]|2\d|3[01])\..*|\[.*\])$/i.test(h)) return "";
      return a;
    } catch (e) { return ""; }
  }
  function mine() {
    const list = [...reports.values()].sort((a, b) => (b.at !== "menu") - (a.at !== "menu") || b.seen - a.seen), r = list[0], cur = window.NGame && NGame.current();
    const g = (r && byPath(r.path)) || (cur && {game: cur.id, build: cur.build});
    if (!g) return {game: "", build: "", at: ""};
    const me = Object.assign({at: r ? r.at : "menu"}, g);
    if (me.at === "server") me.addr = shareable(r.addr);
    if (me.at === "world") {
      me.world = String(r.world || "").slice(0, 40);
      if (r.code && shareable(r.relay)) { me.relay = r.relay; me.code = String(r.code).slice(0, 40); }
    }
    return me;
  }

  /* ---------- sharing it ---------- */
  let sent = "", sentAt = 0, timer = 0, token = "", work = Promise.resolve();
  /* a moment later, because games go through a few states while they connect */
  function changed() { clearTimeout(timer); timer = setTimeout(publish, 2500); paintInvite(); }
  function publish() { return work = work.catch(() => {}).then(write); }
  async function write() {
    if (!ready()) return;
    const me = mine(), m = mode(), to = F.friends.map(f => f.id).sort();
    /* online: Nexus is on screen, or a game is open */
    if (m === "off" || !to.length || (document.hidden && !me.game)) { if (sent) { sent = ""; await call(doc("nexusactivity", user().uid), "DELETE").catch(e => console.warn("[activity]", e)); } return; }
    const d = Object.assign({game: "", build: "", at: ""}, m === "game" ? me : {}), s = JSON.stringify([to, d]);
    if (s === sent && Date.now() - sentAt < BEAT - 5000) return;
    const fields = {to: {arrayValue: {values: to.map(str)}}};
    for (const k in d) fields[k] = str(d[k]);
    try {
      token = await NX_ACCOUNT.token();
      /* replaces the whole document, so an old server or join code never stays behind */
      await commit([{update: {name: doc("nexusactivity", user().uid), fields}, updateTransforms: [now("t")]}]);
      sent = s; sentAt = Date.now();
    } catch (e) { console.warn("[activity] share", e); sentAt = Date.now(); }
  }
  setInterval(() => { if (!ready()) return; ask(); if (Date.now() - sentAt > BEAT - 5000) publish(); }, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { changed(); if (watching()) look(); } });
  addEventListener("nexus:game", () => { ask(); changed(); });
  addEventListener("pagehide", () => {
    if (!sent || !token) return;
    sent = "";
    fetch("https://firestore.googleapis.com/v1/" + doc("nexusactivity", user().uid), {method: "DELETE", keepalive: true, headers: {"Authorization": "Bearer " + token}}).catch(() => {});
  });
  addEventListener("pageshow", e => { if (e.persisted) changed(); });

  /* ---------- friends' ---------- */
  let theirs = new Map(), lookedAt = 0, looking = null, names = null;
  const tell = () => dispatchEvent(new Event("nexus:activity"));
  const watching = () => ready() && !document.hidden && (location.hash.startsWith("#messages") || !!$("#win.fr-open"));
  function look(force) {
    if (!ready() || !F.friends.length) return Promise.resolve();
    if (looking) return looking;
    if (!force && Date.now() - lookedAt < 15000) return Promise.resolve();
    const uid = user().uid;
    return looking = (async () => {
      if (!names) N.getServers().then(l => { names = new Map(l.map(s => [host(s.address), s.name])); tell(); }).catch(() => {});
      const r = await call(ROOT + ":runQuery", "POST", {structuredQuery: {from: [{collectionId: "nexusactivity"}],
        where: {fieldFilter: {field: {fieldPath: "to"}, op: "ARRAY_CONTAINS", value: str(uid)}}, limit: 300}});
      if (!user() || user().uid !== uid) return;
      const next = new Map();
      /* readTime is the server's clock, so a wrong clock here doesn't matter */
      for (const x of r || []) if (x.document) { const d = row(x.document); if (Date.parse(x.readTime) - d.t < GONE) next.set(d.id, d); }
      theirs = next; lookedAt = Date.now(); tell();
    })().catch(e => { console.warn("[activity]", e); lookedAt = Date.now(); }).finally(() => { looking = null; });
  }
  setInterval(() => { if (watching() && Date.now() - lookedAt > LOOK - 1000) look(); }, 10000);
  addEventListener("nexus:view", () => { if (watching()) look(); });

  const host = a => { try { return new URL(a).host.toLowerCase(); } catch (e) { return ""; } };
  const clean = t => window.EAG_CHATFILTER.clean(t).text;
  /* a listed server's name, or the address. An address with a bad word in it isn't shown. */
  function serverName(a) {
    const h = host(a); if (!h) return "a private server";
    const words = h.replace(/[^a-z0-9]+/g, " ");
    return names && names.get(h) || (clean(words) === words ? h : "a server");
  }
  const of = id => F.friends.some(f => f.id === id) && theirs.get(id) || null;
  /* {what: "Eaglercraft 1.8.8", where: "On ArchMC"} */
  function words(a) {
    const v = findVersion(a.game); if (!v) return {what: a.game ? "a game" : "", where: "", v: null};
    const w = clean(a.world || "").trim();
    return {v, what: v.name, short: v.short, where: a.at === "server" ? "On " + serverName(a.addr) : a.at === "guest" ? "In a friend's world" : a.at === "world" ? (w ? `In the world “${w}”` : "In a singleplayer world") : "In the menu"};
  }
  function line(id) {
    const a = of(id); if (!a) return "Offline";
    const w = words(a); if (!w.what) return "Online";
    return "Playing " + (w.short || w.what) + (a.at === "menu" ? "" : " " + w.where[0].toLowerCase() + w.where.slice(1));
  }
  const can = a => !!a && !!findVersion(a.game) && ((a.at === "server" && !!shareable(a.addr || "")) || (a.at === "world" && !!a.code && !!shareable(a.relay || "")));
  const joinable = id => can(of(id));
  /* the "Playing" card on a friend's profile, next to the chat */
  function card(f) {
    const a = of(f.id), w = a && words(a);
    if (!w || !w.what) return "";
    return `<section class="rp-play"><h3>Playing</h3><div>${w.v ? `<img src="${esc(w.v.img)}" alt="">` : ""}<span><b>${esc(w.what)}</b><small>${esc(w.where)}</small></span></div>
      ${can(a) ? `<button type="button" class="btn btn-green" data-p="join">${a.at === "server" ? "Join server" : "Join world"}</button>` : a.at === "world" ? "<p>Not open to friends yet. They can open it to LAN in the game's menu.</p>" : ""}</section>`;
  }

  /* ---------- joining ---------- */
  async function join(f) {
    await look(true);   /* where they are right now */
    const a = of(f.id), who = f.nick || f.name;
    if (!can(a)) { N.toast(a ? `${who} isn't somewhere you can join anymore` : `${who} went offline`); return; }
    if (NGame.running() && !confirm(`Leave your game and join ${who}?`)) return;
    const v = findVersion(a.game);
    if (a.at === "world") NGame.launch(a.game, a.build, {world: {relay: a.relay, code: a.code, name: clean(a.world || "").trim() || f.name + "'s world"}});
    else {
      if (v.noJoin) { navigator.clipboard?.writeText(a.addr).catch(() => {}); N.toast(`${v.short} can't join by itself. The address is copied: add it under Multiplayer.`); }
      NGame.launch(a.game, a.build, {join: a.addr});
    }
  }

  /* ---------- inviting ---------- */
  const asked = new Map();
  const canInvite = () => ready() && mode() === "game" && can(mine());
  async function invite(f) {
    if (!canInvite()) return false;
    if (Date.now() - (asked.get(f.id) || 0) < 15000) { N.toast(`You just invited ${f.nick || f.name}`); return false; }
    asked.set(f.id, Date.now());
    try { await publish(); await F.invite(f.id); N.toast("Invited " + (f.nick || f.name)); return true; }
    catch (e) { asked.delete(f.id); console.warn("[activity] invite", e); N.toast(e.nice ? e.message : "Couldn't invite them. Check your internet and try again."); return false; }
  }
  /* the Invite button in the bar under the game */
  const btn = $("#pbInvite");
  let could = false, repaint = null;
  function paintInvite() {
    const c = canInvite(); btn.hidden = !user(); btn.classList.toggle("go", c);
    if (c !== could) { could = c; if (repaint && $(".pb-pop")) repaint(); }   /* joined or left somewhere with the box open */
  }
  btn.onclick = () => {
    if ($(".pb-pop")) { N.closePops(); return; }
    N.closePops();
    const p = document.createElement("div"); p.className = "pop pb-pop"; p.dataset.temp = "1";
    const paint = () => {
      const me = mine(), list = [...F.friends].sort((a, b) => !!of(b.id) - !!of(a.id) || a.name.localeCompare(b.name));
      p.innerHTML = `<h3>Invite friends</h3>` + (!ready() ? `<p>Friends aren't ready yet.</p>` : !list.length ? `<p>Add friends first, with the Friends button on Home.</p>`
        : mode() !== "game" ? `<p>You're hiding what you play. Turn it on in Settings > Privacy to invite friends.</p>`
        : !can(me) ? `<p>${me.at === "world" ? "Open your world first: press Esc in the game, then <b>Open to LAN</b> or <b>Invite</b>. Keep Hidden off." : me.at === "server" ? "This server only works on your own network, so friends can't join it." : "Join a server or open a world in the game first."}</p>`
        : `<div class="pb-list">${list.map(f => `<div class="fr" data-id="${esc(f.id)}"><span class="av"><img src="${esc(f.face || "data:,")}" alt="" onerror="N_headFail(this)">${of(f.id) ? '<i class="on"></i>' : ""}</span><span class="who"><b>${esc(f.nick || f.name)}</b><small>${esc(line(f.id))}</small></span><button type="button" class="btn btn-acc" data-inv>Invite</button></div>`).join("")}</div>`);
    };
    repaint = paint; paint(); btn.parentNode.append(p);
    look(true).then(() => { if (p.isConnected) paint(); });
    p.onclick = async e => {
      const b = e.target.closest("[data-inv]"), f = b && F.friends.find(x => x.id === b.closest("[data-id]").dataset.id); if (!f) return;
      b.disabled = true; if (await invite(f)) b.textContent = "Invited"; else b.disabled = false;
    };
  };
  /* invites from friends: a small box in the corner, over the game too */
  const box = $("#invited"); let from = null;
  async function invited() {
    const list = Object.entries(F.invites); if (!list.length || document.hidden) return;
    const [id, t] = list.sort((a, b) => b[1] - a[1])[0], f = F.friends.find(x => x.id === id);
    list.forEach(([x]) => F.uninvite(x));
    if (Date.now() - t > 30 * 60000) return;
    await look(true);
    const a = of(id), who = f.nick || f.name;
    if (!can(a)) { N.notify(who + " invited you to play", "They've already left."); return; }
    const w = words(a); from = f;
    N.notify(who + " invited you to play", `${w.what} · ${w.where}`);
    box.innerHTML = `<span class="av"><img src="${esc(f.face || "data:,")}" alt="" onerror="N_headFail(this)"></span><span class="who"><b>${esc(who)} invited you to play</b><small>${esc(w.what)} · ${esc(w.where)}</small></span>
      <button type="button" class="btn" data-no>Not now</button><button type="button" class="btn btn-green" data-yes>Join</button>`;
    box.hidden = false;
  }
  box.onclick = e => { const y = e.target.closest("[data-yes]"); if (!y && !e.target.closest("[data-no]")) return; box.hidden = true; if (y && from) join(from); };

  /* signed in or out, friends loaded, added or removed */
  let had = "";
  addEventListener("nexus:friends", () => {
    paintInvite();
    if (!ready()) { if (!user()) { theirs = new Map(); sent = ""; had = ""; lookedAt = 0; box.hidden = true; } return; }
    const ids = F.friends.map(f => f.id).sort().join();
    if (ids !== had) { had = ids; changed(); if (watching()) look(true); }
    invited();
  });

  window.NActivity = {byPath, of, line, card, joinable, join, invite, canInvite, look, mode, mine,
    setMode(m) { try { localStorage.setItem(MODE, m); } catch (e) {} clearTimeout(timer); publish(); paintInvite(); }};
})();
