/* ============================================================
   EAGLERCRAFT NEXUS: friends, usernames and messages (Firestore through its web address, like js/account.js).
   Separate from Feather Launcher's friends and chats, although the accounts are the same. The rules are in
   firestore.rules in the featherlauncher repo.

   - nexusnames/<username in lowercase> = {uid}: who has that username. One account each, first come first served.
   - nexusprofiles/<uid> = {name, face, friends, bio, pronouns}: friends are the uids this person added. Someone can read it only if
     its owner added them. Two people are friends once each has added the other; until then it's a request.
   - nexusinbox/<uid> = {unread, sent, hidden, invites}: who sent a message that isn't read yet, the usernames of requests
     sent, people whose requests stay hidden (declined, unfriended or blocked), and who invited this player to play
     (js/activity.js). Only its owner reads it.
   - nexuschats/<uid>_<uid>/msgs/<id> = {by, text, t}: the messages. Only those two can read them.
   - nexuschatreports, nexusflags, nexusbans: reports and bans, handled on admin.html.
   Every message goes through js/chatfilter.js before it's sent and again when it's shown.

   Cost (Firebase's free plan, shared with Feather: 50,000 reads and 20,000 writes a day): a message is 2 writes. New
   messages are looked for every minute (1 read), every 20 seconds on the Messages page, and every 3 to 20 seconds in an open
   chat. The friends list (1 read a friend) is loaded again every 5 minutes. Everything stops while the tab is hidden.

   window.NFriends.state: "off" (signed out), "loading", "name" (needs a username nobody else has; see .why), "setup" (the
   rules aren't published), "error" or "ready". Every change fires "nexus:friends" on window.
   ============================================================ */
(function () {
  const ROOT = "projects/featherlauncher-30f99/databases/(default)/documents";
  const MAX = 300, NICKS = "nexus.nicks", PINS = "nexus.pins";
  const doc = (col, id) => `${ROOT}/${col}/${id}`;
  const str = v => ({stringValue: String(v)});
  const now = field => ({fieldPath: field, setToServerValue: "REQUEST_TIME"});
  const nice = msg => Object.assign(new Error(msg), {nice: true});
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), n => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"[n % 62]).join("");
  const cidFor = (a, b) => [a, b].sort().join("_");
  const clean = t => window.EAG_CHATFILTER.clean(t).text;
  const user = () => window.NX_ACCOUNT && NX_ACCOUNT.user;
  const myName = () => { try { return (localStorage.getItem("eag.name") || "").trim(); } catch (e) { return ""; } };

  /* ---------- Firestore ---------- */
  async function call(path, method, body) {
    const token = await NX_ACCOUNT.token(); if (!token) throw nice("Sign in first.");
    const r = await fetch("https://firestore.googleapis.com/v1/" + path, {method: method || "GET", signal: AbortSignal.timeout(12000),
      headers: {"Authorization": "Bearer " + token, "Content-Type": "application/json"}, body: body && JSON.stringify(body)});
    if (r.status === 404) return null;
    if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), {status: r.status, denied: r.status === 403});
    return r.json();
  }
  const commit = writes => call(ROOT + ":commit", "POST", {writes});
  const val = f => !f ? undefined : "stringValue" in f ? f.stringValue : "timestampValue" in f ? Date.parse(f.timestampValue)
    : "arrayValue" in f ? (f.arrayValue.values || []).map(val) : "mapValue" in f ? fields(f.mapValue) : undefined;
  const fields = d => { const o = {}; for (const k in d && d.fields || {}) o[k] = val(d.fields[k]); return o; };
  const row = d => Object.assign(fields(d), {id: d.name.split("/").pop(), made: Date.parse(d.createTime)});
  const query = async (parent, q) => ((await call(parent + ":runQuery", "POST", {structuredQuery: q})) || []).filter(r => r.document).map(r => row(r.document));
  /* one entry of a map in my inbox: set it, or delete it with value null */
  const inboxWrite = (uid, entries) => {
    const f = {}, mask = [];
    for (const [map, id, value] of entries) { mask.push(map + ".`" + id + "`"); if (value !== null) (f[map] = f[map] || {mapValue: {fields: {}}}).mapValue.fields[id] = str(value); }
    return {update: {name: doc("nexusinbox", uid), fields: f}, updateMask: {fieldPaths: mask}};
  };

  /* ---------- state ---------- */
  const F = window.NFriends = {state: "off", why: "", name: "", face: "", bio: "", pronouns: "", friends: [], requests: [], sent: [], unread: 0, invites: {}, MAX, BIO: 190, PRONOUNS: 40};
  let me = null, inbox = {}, them = [], last = new Map(), loadedAt = 0, loading = null, timer = 0, run = 0, openId = "";
  const tell = () => window.dispatchEvent(new Event("nexus:friends"));
  const set = (state, why) => { F.state = state; F.why = why || ""; tell(); };

  function build() {
    const mine = new Set(me.friends || []), hidden = inbox.hidden || {}, sent = inbox.sent || {}, unread = inbox.unread || {};
    const nicks = read(NICKS, {}), pins = read(PINS, []), added = new Set(them.map(p => p.id));
    F.name = me.name; F.face = me.face || ""; F.bio = me.bio || ""; F.pronouns = me.pronouns || "";
    F.friends = them.filter(p => mine.has(p.id)).map(p => ({id: p.id, name: p.name, face: p.face, made: p.made, bio: clean(p.bio || ""), pronouns: clean(p.pronouns || ""), nick: nicks[p.id] || "", pinned: pins.includes(p.id),
      last: last.get(p.id) || null, unread: !!unread[p.id] && openId !== p.id})).sort((a, b) => a.name.localeCompare(b.name));
    F.requests = them.filter(p => !mine.has(p.id) && !hidden[p.id]).map(p => ({id: p.id, name: p.name, face: p.face}));
    F.sent = [...mine].filter(id => !added.has(id) && sent[id]).map(id => ({id, name: sent[id]}));
    F.unread = F.friends.filter(f => f.unread).length;
    F.invites = {}; for (const f of F.friends) if ((inbox.invites || {})[f.id]) F.invites[f.id] = inbox.invites[f.id];
  }

  /* ---------- usernames ----------
     Takes a username for this account, letting go of the old one. Throws a nice error when someone else has it. */
  async function claim(name) {
    const uid = user().uid, key = name.toLowerCase();
    if (clean(name) !== name) throw nice("Pick another username. That one isn't allowed.");
    if (!me) { const d = await call(doc("nexusprofiles", uid)); me = d && row(d); }
    if (me && me.name === name) return;
    const taken = () => Object.assign(nice(`Someone else already uses the name ${name}. Pick another one.`), {taken: true});
    const owner = async () => fields(await call(doc("nexusnames", key))).uid;
    const had = await owner(); if (had && had !== uid) throw taken();
    const writes = [];
    if (me && me.name.toLowerCase() !== key) writes.push({delete: doc("nexusnames", me.name.toLowerCase())});
    if (!had) writes.push({update: {name: doc("nexusnames", key), fields: {uid: str(uid)}}, currentDocument: {exists: false}});
    const next = me ? {name: str(name)} : {name: str(name), face: str(await face()), friends: {arrayValue: {values: []}}};
    writes.push({update: {name: doc("nexusprofiles", uid), fields: next}, updateMask: {fieldPaths: Object.keys(next)}, currentDocument: {exists: !!me}});
    try { await commit(writes); }
    catch (e) { const now = await owner().catch(() => null); if (now && now !== uid) throw taken(); throw e; }   /* someone took it a moment before */
    me = me ? Object.assign(me, {name}) : {id: uid, name, face: next.face.stringValue, friends: []};
  }
  /* the face of the skin picked in the Locker, 8 by 8 pixels */
  async function face() {
    try { const f = await window.N_face(); return /^data:image\/png;base64,/.test(f) && f.length <= 2000 ? f : ""; } catch (e) { return ""; }
  }

  /* ---------- loading ---------- */
  async function load() {
    const uid = user().uid, mineRun = run;
    if (!me) { const d = await call(doc("nexusprofiles", uid)); if (mineRun !== run) return; me = d && row(d); }
    const name = myName(); let why = "";
    if (!me || me.name !== name) {
      if (!/^[A-Za-z0-9_]{3,16}$/.test(name) || name.toLowerCase() === "player") why = "Pick a username so friends can find you.";
      else try { await claim(name); } catch (e) { if (!e.nice) throw e; why = e.message; }
      if (mineRun !== run) return;
      /* never had a username here: friends wait until they pick one. Otherwise friends keep seeing the old one. */
      if (!me) return set("name", why);
    }
    const [box, list, pic] = await Promise.all([call(doc("nexusinbox", uid)),
      query(ROOT, {from: [{collectionId: "nexusprofiles"}], where: {fieldFilter: {field: {fieldPath: "friends"}, op: "ARRAY_CONTAINS", value: str(uid)}}, limit: 300}), face()]);
    if (mineRun !== run) return;
    inbox = fields(box); them = list; loadedAt = Date.now();
    if (pic && pic !== me.face) { me.face = pic; commit([{update: {name: doc("nexusprofiles", uid), fields: {face: str(pic)}}, updateMask: {fieldPaths: ["face"]}, currentDocument: {exists: true}}]).catch(e => console.warn("[friends] face", e)); }
    build(); set("ready", why);
    if (location.hash.startsWith("#messages")) previews();
  }
  function refresh() {
    if (!user()) return Promise.resolve();
    if (loading) return loading;
    const mineRun = run;
    return loading = load().catch(e => {
      console.warn("[friends]", e);
      if (mineRun === run && F.state !== "ready") set(e.denied ? "setup" : "error");
    }).finally(() => { if (mineRun === run) { loading = null; plan(); } });
  }
  /* the newest message of each chat for the Messages list: read once, then again when something new arrives */
  async function previews() {
    const mineRun = run, unread = inbox.unread || {}, want = F.friends.filter(f => !last.has(f.id) || (unread[f.id] || 0) > (last.get(f.id) || {t: 0}).t).slice(0, 40);
    if (!want.length) return;
    await Promise.all(want.map(async f => { const m = (await messages(f.id, 0, 1).catch(() => []))[0]; if (mineRun === run && m) note(f.id, m); else if (mineRun === run && !last.has(f.id)) last.set(f.id, null); }));
    if (mineRun === run) { build(); tell(); }
  }
  const note = (id, m) => { const l = last.get(id); if (!l || m.t >= l.t) last.set(id, {text: clean(m.text), mine: m.by === user().uid, t: m.t}); };

  const relay = () => location.hash.startsWith("#messages");
  function plan() { clearTimeout(timer); timer = setTimeout(tick, relay() ? 20000 : 60000); }
  async function tick() {
    if (document.hidden || !user() || loading) return plan();
    if (F.state !== "ready" || Date.now() - loadedAt > 300000) return F.state === "name" || F.state === "setup" ? plan() : refresh();
    const mineRun = run;
    try {
      const box = fields(await call(doc("nexusinbox", user().uid))); if (mineRun !== run) return;
      const before = JSON.stringify(inbox.unread || {}), invites = JSON.stringify(inbox.invites || {}); inbox = box;
      if (JSON.stringify(box.invites || {}) !== invites) { build(); tell(); }
      if (JSON.stringify(box.unread || {}) !== before) {
        build(); tell(); if (relay()) previews();
        if (Object.keys(box.unread || {}).some(id => !F.friends.some(f => f.id === id))) return refresh();   /* from someone who just accepted */
      }
    } catch (e) { console.warn("[friends] inbox", e); }
    plan();
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && user() && F.state !== "off") tick(); });
  addEventListener("nexus:view", e => {
    if (F.state === "off" || F.state === "loading" || !["home", "messages"].includes(e.detail)) return;
    if (F.state !== "ready" || Date.now() - loadedAt > 60000) refresh(); else { if (e.detail === "messages") previews(); plan(); }
  });

  /* wait for the account's own username to arrive before using the one in this browser */
  function reset() { run++; clearTimeout(timer); me = null; inbox = {}; them = []; last = new Map(); loading = null; loadedAt = 0; F.name = F.face = F.bio = F.pronouns = ""; F.friends = []; F.requests = []; F.sent = []; F.unread = 0; F.invites = {}; }
  let who = "";
  addEventListener("nexus:account", () => { const id = user() ? user().uid : ""; if (id === who) return; who = id; reset(); set(id ? "loading" : "off"); });
  addEventListener("nexus:synced", () => { if (user()) refresh(); });

  /* ---------- friends ---------- */
  const link = (uid, on) => ({transform: {document: doc("nexusprofiles", user().uid), fieldTransforms: [{fieldPath: "friends",
    [on ? "appendMissingElements" : "removeAllFromArray"]: {values: [str(uid)]}}]}, currentDocument: {exists: true}});
  function local(uid, on, sent, hidden) {
    me.friends = (me.friends || []).filter(x => x !== uid).concat(on ? [uid] : []);
    inbox.sent = Object.assign({}, inbox.sent); inbox.hidden = Object.assign({}, inbox.hidden);
    if (sent) inbox.sent[uid] = sent; else delete inbox.sent[uid];
    if (hidden) inbox.hidden[uid] = hidden; else delete inbox.hidden[uid];
    build(); tell();
  }
  /* add by username. Gives back "friends" when they had already added you, else "sent". */
  F.add = async name => {
    if (F.state !== "ready") throw nice("Friends aren't ready yet.");
    if (name.toLowerCase() === me.name.toLowerCase()) throw nice("That's your own username.");
    const uid = fields(await call(doc("nexusnames", name.toLowerCase()))).uid;
    if (!uid) throw nice(`No one called ${name} uses friends on Nexus yet.`);
    if (F.friends.some(f => f.id === uid)) throw nice(name + " is already your friend.");
    if (F.sent.some(f => f.id === uid)) throw nice("You already sent " + name + " a request.");
    if ((me.friends || []).length >= 300) throw nice("Your friends list is full.");
    await commit([link(uid, true), inboxWrite(user().uid, [["sent", uid, name], ["hidden", uid, null]])]);
    local(uid, true, name, "");
    await refresh();
    return F.friends.some(f => f.id === uid) ? "friends" : "sent";
  };
  F.accept = async p => { await commit([link(p.id, true), inboxWrite(user().uid, [["hidden", p.id, null]])]); local(p.id, true, "", ""); };
  /* decline a request, cancel one you sent, unfriend or block: all of them stop messages both ways, and the other
     person's request stays hidden. Adding their username again undoes it. */
  F.remove = async p => { await commit([link(p.id, false), inboxWrite(user().uid, [["hidden", p.id, p.name], ["sent", p.id, null], ["unread", p.id, null], ["invites", p.id, null]])]); local(p.id, false, "", p.name); };
  F.nick = (id, n) => { const all = read(NICKS, {}); if (n) all[id] = n; else delete all[id]; write(NICKS, all); build(); tell(); };
  F.pin = id => { const l = read(PINS, []); write(PINS, l.includes(id) ? l.filter(x => x !== id) : l.concat(id)); build(); tell(); };
  F.refresh = refresh;
  /* ask a friend to come and play (js/activity.js): only who and when; where to is in this player's activity */
  F.invite = async (id, more) => {
    try { await commit((more || []).concat({update: {name: doc("nexusinbox", id), fields: {}}, updateMask: {fieldPaths: []}, updateTransforms: [now("invites.`" + user().uid + "`")]})); }
    catch (e) { throw e.denied ? nice("Not sent. Wait a few seconds and try again") : e; }
  };
  /* an invite was answered or has been shown */
  F.uninvite = id => {
    if (!(inbox.invites || {})[id]) return;
    delete inbox.invites[id]; build();
    commit([Object.assign(inboxWrite(user().uid, [["invites", id, null]]), {currentDocument: {exists: true}})]).catch(e => console.warn("[friends] invite", e));
  };
  F.db = {ROOT, call, commit, doc, str, now, row, user};   /* for js/activity.js */
  /* bio and pronouns, shown on this player's profile to the friends they added. Gives back true when the filter changed something. */
  F.saveAbout = async (bio, pronouns) => {
    if (F.state !== "ready") throw nice("Friends aren't ready yet. Try again in a moment.");
    const b = clean(bio.trim().replace(/\n{3,}/g, "\n\n")).slice(0, F.BIO), p = clean(pronouns.replace(/\s+/g, " ").trim()).slice(0, F.PRONOUNS);
    try { await commit([{update: {name: doc("nexusprofiles", user().uid), fields: {bio: str(b), pronouns: str(p)}}, updateMask: {fieldPaths: ["bio", "pronouns"]}, currentDocument: {exists: true}}]); }
    catch (e) { throw e.denied ? nice("Bios aren't switched on yet. Try again a bit later.") : e; }
    me.bio = b; me.pronouns = p; build(); tell();
    return b !== bio.trim() || p !== pronouns.trim();
  };
  /* before a new username is saved. Only a name someone else has (or a rude one) stops it: with Firebase out of reach
     the name still works for playing, and it's tried again on the next visit. */
  F.rename = async name => {
    if (!user()) return;
    if (loading) await loading;   /* it may be claiming a name too, or still finding out which one this account has */
    try { await claim(name); } catch (e) { if (e.nice) throw e; console.warn("[friends] username", e); return; }
    if (F.state === "ready") { build(); set("ready"); }   /* otherwise setName loads friends once the name is saved */
  };

  /* ---------- messages ---------- */
  async function messages(friend, after, limit) {
    const q = {from: [{collectionId: "msgs"}], orderBy: [{field: {fieldPath: "t"}, direction: after ? "ASCENDING" : "DESCENDING"}], limit};
    if (after) q.where = {fieldFilter: {field: {fieldPath: "t"}, op: "GREATER_THAN", value: {timestampValue: new Date(after).toISOString()}}};
    const list = await query(`${ROOT}/nexuschats/${cidFor(user().uid, friend)}`, q);
    return after ? list : list.reverse();
  }
  /* when the first message of a chat was sent, for the profile next to it (1 read a visit); 0 when there isn't one */
  const firsts = new Map();
  F.firstAt = async friend => {
    const cid = cidFor(user().uid, friend);
    if (!firsts.has(cid)) {
      const m = (await query(`${ROOT}/nexuschats/${cid}`, {from: [{collectionId: "msgs"}], orderBy: [{field: {fieldPath: "t"}, direction: "ASCENDING"}], limit: 1}))[0];
      if (!m) return 0;
      firsts.set(cid, m.t);
    }
    return firsts.get(cid);
  };
  function markRead(friend) {
    if (!(inbox.unread || {})[friend]) return;
    delete inbox.unread[friend]; build(); tell();
    commit([Object.assign(inboxWrite(user().uid, [["unread", friend, null]]), {currentDocument: {exists: true}})]).catch(e => console.warn("[friends] read", e));
  }
  /* open a chat (the "source" js/relay.js asks for). Checks every 3 seconds while you're chatting, slower when it's quiet. */
  F.open = (friend, onMsgs, onError) => {
    const known = new Set(), mineRun = run, uid = user().uid; let msgs = [], newest = 0, t = 0, quiet = 0, closed = false, busy = null, first = true;
    openId = friend;
    function take(list) {
      const fresh = list.filter(m => !known.has(m.id)); fresh.forEach(m => known.add(m.id));
      if (!fresh.length && !first) return false;
      first = false;
      msgs = msgs.concat(fresh).sort((a, b) => a.t - b.t).slice(-200);
      if (fresh.length) {
        newest = Math.max(newest, ...fresh.map(m => m.t)); note(friend, msgs[msgs.length - 1]);
        if (fresh.some(m => m.by !== uid)) inbox.unread = Object.assign({}, inbox.unread, {[friend]: 1});   /* so it's marked as read */
      }
      markRead(friend); build(); tell();
      onMsgs(msgs.map(m => ({id: m.id, text: clean(m.text), mine: m.by === uid, t: m.t})));
      return !!fresh.length;
    }
    const gone = () => closed || mineRun !== run;
    function poll() {
      clearTimeout(t);
      if (busy) return busy;
      if (gone()) return Promise.resolve();
      return busy = (async () => {
        try { const list = document.hidden ? null : await messages(friend, newest, 50); if (gone()) return; if (list) quiet = take(list) ? 0 : quiet + 1; }
        catch (e) { quiet++; if (!gone()) onError(e); }
        finally { busy = null; if (!gone()) t = setTimeout(poll, quiet < 10 ? 3000 : quiet < 30 ? 8000 : 20000); }
      })();
    }
    const vis = () => { if (!document.hidden) { quiet = 0; poll(); } };
    document.addEventListener("visibilitychange", vis);
    poll();
    let queue = Promise.resolve(), sentAt = 0;
    async function send(text) {
      const cleaned = clean(text.trim()).slice(0, MAX); if (!cleaned) return;
      /* the rules allow one message a second */
      const wait = sentAt + 1100 - Date.now(); if (wait > 0) await new Promise(ok => setTimeout(ok, wait));
      try {
        await commit([
          {update: {name: `${ROOT}/nexuschats/${cidFor(uid, friend)}/msgs/${rid()}`, fields: {by: str(uid), text: str(cleaned)}}, currentDocument: {exists: false}, updateTransforms: [now("t")]},
          {update: {name: doc("nexusinbox", friend), fields: {}}, updateMask: {fieldPaths: []}, updateTransforms: [now("unread.`" + uid + "`")]}
        ]);
      } catch (e) {
        if (!e.denied) throw e;
        const ban = await call(doc("nexusbans", uid)).catch(() => null);
        throw nice(ban ? "You've been banned from chat" : "Not sent. They may have removed you as a friend");
      } finally { sentAt = Date.now(); }
      quiet = 0; if (busy) await busy; await poll();
    }
    return {
      send(text) { const p = queue.then(() => send(text)); queue = p.catch(() => {}); return p; },
      /* the last messages, for a report */
      recent: () => msgs.slice(-30).map(m => ({by: m.by === uid ? "reporter" : "reported", text: m.text, t: m.t})),
      close() { closed = true; clearTimeout(t); document.removeEventListener("visibilitychange", vis); if (openId === friend) openId = ""; }
    };
  };
  /* tell the launcher's owner about someone's messages. The flag lets the owner read that one chat to check. */
  F.report = async (f, reason, more, recent) => {
    const uid = user().uid, cid = cidFor(uid, f.id), msg = m => ({mapValue: {fields: {by: str(m.by), text: str(m.text), t: {integerValue: String(m.t)}}}});
    /* their bio and pronouns go along, since those can be the problem too */
    const about = [f.pronouns && "Pronouns: " + f.pronouns, f.bio && "Bio: " + f.bio].filter(Boolean).map(text => ({by: "reported", text, t: Date.now()}));
    await commit([
      {update: {name: doc("nexuschatreports", rid()), fields: {by: str(uid), byName: str(me.name), about: str(f.id), aboutName: str(f.name), cid: str(cid),
        reason: str(reason), note: str(more.slice(0, 500)), msgs: {arrayValue: {values: recent.concat(about).map(msg)}}, status: str("open")}}, currentDocument: {exists: false}, updateTransforms: [now("t")]},
      {update: {name: doc("nexusflags", cid), fields: {}}, updateMask: {fieldPaths: []}, updateTransforms: [now("t")]}
    ]);
  };
})();
