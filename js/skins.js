/* Eaglercraft Nexus: the Locker skin and username, written into every game profile on this address.
   Taken from Feather Launcher (js/skins.js) unchanged in how it writes, because the hosted games and their patches
   read these same keys ("eag.name", "eag.skin", "<namespace>.p"). Do not rename them.
   Added for Nexus: the Locker's cape ("eag.cape"), written into the same profiles. */
/* FeatherLauncher skins: one skin, saved into every client that keeps its skin where the launcher can reach it.
   Eaglercraft clients keep the player profile (username, chosen skin, custom skins, capes) in localStorage under
   "<namespace>.p" as base64 NBT: gzipped in EaglercraftX 1.8.8 / 1.12.2 and their clients, plain in Eaglercraft 26.x.
   Fields: presetSkin (int, -1 = use a custom skin), customSkin (int, index in skins), username (string),
   skins (list of {name, data: 16384 bytes, 64x64 pixels as A,B,G,R, model: 0 Steve / 1 Alex}), capes...
   localStorage belongs to one site, so only clients served from this site (or the second site on the same
   github.io address) share it. Clients that open on eaglercraft.com or other sites keep their own skins. */
(function () {
  if (window.FSkins) return;
  const SKIN_NAME = "Nexus";
  /* ---------- NBT ---------- */
  function readNBT(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let p = 0;
    const str = () => { const n = dv.getUint16(p); p += 2; const s = new TextDecoder().decode(bytes.subarray(p, p + n)); p += n; return s; };
    const val = t => {
      switch (t) {
        case 1: return {t, v: dv.getInt8(p++)};
        case 2: { const v = dv.getInt16(p); p += 2; return {t, v}; }
        case 3: { const v = dv.getInt32(p); p += 4; return {t, v}; }
        case 4: { const v = dv.getBigInt64(p); p += 8; return {t, v}; }
        case 5: { const v = dv.getFloat32(p); p += 4; return {t, v}; }
        case 6: { const v = dv.getFloat64(p); p += 8; return {t, v}; }
        case 7: { const n = dv.getInt32(p); p += 4; const v = bytes.slice(p, p + n); p += n; return {t, v}; }
        case 8: return {t, v: str()};
        case 9: { const et = dv.getInt8(p++), n = dv.getInt32(p); p += 4; const v = []; for (let i = 0; i < n; i++) v.push(val(et)); return {t, et, v}; }
        case 10: { const v = new Map(); for (;;) { const ct = dv.getInt8(p++); if (ct === 0) break; const k = str(); v.set(k, val(ct)); } return {t, v}; }
        case 11: { const n = dv.getInt32(p); p += 4; const v = []; for (let i = 0; i < n; i++, p += 4) v.push(dv.getInt32(p)); return {t, v}; }
        case 12: { const n = dv.getInt32(p); p += 4; const v = []; for (let i = 0; i < n; i++, p += 8) v.push(dv.getBigInt64(p)); return {t, v}; }
        default: throw new Error("bad NBT tag " + t);
      }
    };
    if (bytes[p++] !== 10) throw new Error("not an NBT compound");
    str();
    return val(10);
  }
  function writeNBT(root) {
    const out = []; const enc = new TextEncoder();
    const u8 = n => out.push(n & 255), u16 = n => out.push((n >> 8) & 255, n & 255), i32 = n => out.push((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
    const str = s => { const b = enc.encode(s); u16(b.length); for (const x of b) out.push(x); };
    const num = (n, fn) => { const dv = new DataView(new ArrayBuffer(8)); dv[fn](0, n); return new Uint8Array(dv.buffer, 0, {setInt16: 2, setFloat32: 4, setFloat64: 8, setBigInt64: 8}[fn]); };
    const val = x => {
      switch (x.t) {
        case 1: u8(x.v); break;
        case 2: out.push(...num(x.v, "setInt16")); break;
        case 3: i32(x.v); break;
        case 4: out.push(...num(x.v, "setBigInt64")); break;
        case 5: out.push(...num(x.v, "setFloat32")); break;
        case 6: out.push(...num(x.v, "setFloat64")); break;
        case 7: i32(x.v.length); for (const b of x.v) out.push(b); break;
        case 8: str(x.v); break;
        case 9: u8(x.v.length ? x.v[0].t : (x.et || 0)); i32(x.v.length); x.v.forEach(val); break;
        case 10: for (const [k, c] of x.v) { u8(c.t); str(k); val(c); } u8(0); break;
        case 11: i32(x.v.length); x.v.forEach(i32); break;
        case 12: i32(x.v.length); x.v.forEach(n => out.push(...num(n, "setBigInt64"))); break;
      }
    };
    u8(10); str(""); val(root);
    return new Uint8Array(out);
  }
  /* ---------- gzip / base64 ---------- */
  const pipe = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
  const gunzip = b => pipe(b, new DecompressionStream("gzip"));
  const gzip = b => pipe(b, new CompressionStream("gzip"));
  const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const toB64 = b => { let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };

  /* ---------- skin pictures ---------- */
  /* any 64x64 or 64x32 skin picture -> 64x64 canvas (old 64x32 skins get their left arm and leg mirrored in, like the game does) */
  function to64(img) {
    if (img.width !== 64 || (img.height !== 64 && img.height !== 32)) throw new Error("Skins must be 64x64 or 64x32 pixels (this one is " + img.width + "x" + img.height + ")");
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0);
    if (img.height === 32) {
      const flip = (sx, sy, w, h, dx, dy) => { g.save(); g.translate(dx + w, dy); g.scale(-1, 1); g.drawImage(img, sx, sy, w, h, 0, 0, w, h); g.restore(); };
      /* leg (0,16) -> (16,48), arm (40,16) -> (32,48), each face mirrored (same as SkinConverter.convert64x32to64x64) */
      for (const [ox, oy, dx, dy] of [[0, 16, 16, 48], [40, 16, 32, 48]]) {
        flip(ox + 4, oy, 4, 4, dx + 4, dy); flip(ox + 8, oy, 4, 4, dx + 8, dy);
        flip(ox + 0, oy + 4, 4, 12, dx + 8, dy + 4); flip(ox + 4, oy + 4, 4, 12, dx + 4, dy + 4);
        flip(ox + 8, oy + 4, 4, 12, dx + 0, dy + 4); flip(ox + 12, oy + 4, 4, 12, dx + 12, dy + 4);
      }
    }
    return c;
  }
  /* 64x64 canvas -> the 16384 bytes the game keeps (A,B,G,R per pixel, checked in 1.8.8 and 26.3; body front forced opaque like the game does) */
  function rawSkin(c) {
    const px = c.getContext("2d").getImageData(0, 0, 64, 64).data, out = new Uint8Array(16384);
    for (let i = 0; i < 16384; i += 4) { out[i] = px[i + 3]; out[i + 1] = px[i + 2]; out[i + 2] = px[i + 1]; out[i + 3] = px[i]; }
    for (let y = 20; y < 32; y++) for (let x = 16; x < 40; x++) out[(y << 8) | (x << 2)] = 255;
    return out;
  }
  /* 64x32 (or 32x32) cape picture -> the 1173 bytes the game keeps: 23x17 pixels as B,G,R. The cape is the first 22 columns;
     column 23 holds a strip of the elytra (same as SkinConverter.convertCape32x32RGBAto23x17RGB). Clear pixels are black. */
  function rawCape(c) {
    const px = c.getContext("2d").getImageData(0, 0, 32, 32).data, out = new Uint8Array(1173);
    const put = (sx, sy, dx, dy) => { const i = (sy * 32 + sx) * 4, j = (dy * 23 + dx) * 3; if (px[i + 3]) { out[j] = px[i + 2]; out[j + 1] = px[i + 1]; out[j + 2] = px[i]; } };
    for (let y = 0; y < 17; y++) for (let x = 0; x < 22; x++) put(x, y, x, y);
    for (let y = 0; y < 11; y++) put(22, y + 11, 22, y + 6);
    return out;
  }
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("That file isn't a picture the browser can open")); i.src = src; });

  /* ---------- profiles ---------- */
  /* Where clients keep their profile on this site. gz: the format a fresh profile is written in. */
  /* session: 26.2, 26.3 and Dylan Client share the 1.8.8 profile, but start the game as "<ns>.username", so the launcher's
     name goes there as well, once each time it changes. */
  const TARGETS = [
    {ns: "_eaglercraftX", gz: true, session: true, label: "EaglercraftX 1.8.8, Eaglercraft 26.x and their clients"},
    {ns: "_eaglercraft_1.12", gz: true, label: "Eaglercraft 1.12.2 and its clients"},
    /* 26.4 has its own name so it doesn't read the 1.8.8 clients' settings (it crashed on them). It plays as the
       name in "<ns>.username" (base64), so the launcher's name is written there and into the profile too. */
    {ns: "_eaglercraft26", gz: false, user: true, label: "Eaglercraft 26.4"},
    /* 26.4.1 (q13x's port) has its own name too, and works the same way. Checked in the game. */
    {ns: "_eaglercraftX_26_4", gz: false, user: true, label: "Eaglercraft 26.4.1"},
    /* 1.17.1 (q13x's port) works the same way as 26.4.1, with a gzipped profile. Checked in the game. */
    {ns: "_eaglercraftX_1_17_1", gz: true, user: true, name: true, label: "Eaglercraft 1.17.1"},
    /* 1.10.2 and 1.11.2 (q13x's ports, WASM and JS) keep their own profiles the same way as 1.21.11. Checked in all four. */
    {ns: "_eaglercraftX_1_10_2", gz: true, name: true, label: "Eaglercraft 1.10.2"},
    {ns: "_eaglercraftX_1_11_2", gz: true, name: true, label: "Eaglercraft 1.11.2"},
    /* 1.21.11 (WASM and JS) keeps its own profile; it makes up a random name until one is saved, so the
       launcher's name is always written into it (name: true). */
    {ns: "_eaglercraft_1.21", gz: true, name: true, label: "Eaglercraft 1.21.11"},
    /* 1.18.2 (WASM and JS) keeps its own profile the same way as 1.21.11. Checked in both. */
    {ns: "_eaglercraft_1.18", gz: true, name: true, label: "Eaglercraft 1.18.2"},
    /* Nexus: EaglercraftX 1.13.2 keeps the same kind of profile under its own name, and also makes up a random
       name until one is saved (checked in the game) */
    {ns: "_eaglercraft1.13", gz: true, name: true, label: "EaglercraftX 1.13.2"},
    /* Nexus: EaglercraftX 1.9.4 (Beacon Launcher's port) keeps the same profile under its own name, but saves its skin
       and cape lists as a compound {count, "0", "1", ...} instead of a list (counted: true). Like 1.13.2 it makes up a random name until one is saved. Checked in the game. */
    {ns: "_net_norshare_eaglercraft_1.9.4_", gz: true, counted: true, rgb: true, name: true, label: "EaglercraftX 1.9.4"},
    /* rgb: 1.9.4 (WASM) and 1.19.4 keep red first and blue last, the other way round from the rest. Seen in the games. */
    /* 1.19.4 U1 (WASM and JS) keeps the same kind of profile as 1.9.4. Checked in both. */
    {ns: "_net_norshare_eaglercraft_1.19.4_", gz: true, counted: true, rgb: true, name: true, label: "EaglercraftX 1.19.4"},
    /* 26.2 clients with a profile of their own (localStorageNamespace in each one's page). Like 26.4, they start the
       game as the name in "<ns>.username", or a random one without it. Checked in the games. */
    {ns: "_eaglercraftOpus", gz: false, user: true, label: "Opus Client"},
    {ns: "_eaglercraftX_oneclient", gz: false, user: true, label: "OneClient"},
    {ns: "_eaglercraftX_lunar", gz: false, user: true, label: "Lunar"},
    {ns: "_eaglercraftX_lunar188", gz: true, name: true, label: "Lunar 1.8.8"},
    {ns: "_eaglercraftX_dawn", gz: false, user: true, label: "Dawn"},
    /* Chromium's 1.x versions have their own profiles. 26.2 uses the shared one, and 26.3 keeps files instead (syncChromium263) */
    {ns: "_chromium_oneeight", gz: true, name: true, label: "Chromium 1.8.8"},
    {ns: "_chromium_onetwelve", gz: true, name: true, label: "Chromium 1.12.2"},
    {ns: "_chromium_1161", gz: true, name: true, session: true, label: "Chromium 1.16.1"}
  ];
  /* skin or cape bytes with red and blue traded. step: bytes per pixel, at: where the first of the three colors is */
  const flipRB = (d, step, at) => { const o = d.slice(); for (let i = 0; i < o.length; i += step) { o[i + at] = d[i + at + 2]; o[i + at + 2] = d[i + at]; } return o; };
  /* skin/cape lists: a plain NBT list, or 1.9.4's and 1.19.4's {count, "0", "1", ...} */
  const listOf = v => !v ? [] : v.t === 9 ? v.v : v.t === 10 ? Array.from({length: Math.max(0, +(v.v.get("count") || {v: 0}).v)}, (_, i) => v.v.get(String(i))).filter(Boolean) : [];
  const listTag = (items, counted) => counted ? {t: 10, v: new Map([["count", {t: 3, v: items.length}], ...items.map((x, i) => [String(i), x])])} : {t: 9, et: 10, v: items};
  async function readProfile(ns) {
    const s = localStorage.getItem(ns + ".p");
    if (!s) return null;
    let b = fromB64(s), gz = false;
    if (b[0] === 0x1f && b[1] === 0x8b) { b = await gunzip(b); gz = true; }
    return {root: readNBT(b), gz};
  }
  function newRoot(username, counted) {
    return {t: 10, v: new Map([["presetSkin", {t: 3, v: 0}], ["customSkin", {t: 3, v: -1}], ["presetCape", {t: 3, v: 0}], ["customCape", {t: 3, v: -1}],
      ["username", {t: 8, v: username}], ["skins", listTag([], counted)], ["capes", listTag([], counted)]])};
  }
  /* puts one skin or cape into a profile's list, in place of the one Nexus put there before, and picks it */
  const isOurs = s => s.t === 10 && s.v.get("name") && s.v.get("name").v === SKIN_NAME;
  function wear(m, list, preset, custom, fields, counted) {
    const items = listOf(m.get(list)), entry = {t: 10, v: new Map([["name", {t: 8, v: SKIN_NAME}], ...fields])};
    let i = items.findIndex(isOurs);
    if (i < 0) { items.push(entry); i = items.length - 1; } else items[i] = entry;
    m.set(list, listTag(items, counted));
    m.set(preset, {t: 3, v: -1});
    m.set(custom, {t: 3, v: i});
  }
  /* puts the skin and the cape (either can be missing) into one client family's profile, keeping its username, other skins and capes */
  async function applyTo(t, skin, cape, username) {
    let prof = null;
    try { prof = await readProfile(t.ns); } catch (e) { prof = null; }
    const root = prof ? prof.root : newRoot(username || "", t.counted);
    const m = root.v;
    if (skin) wear(m, "skins", "presetSkin", "customSkin", [["data", {t: 7, v: t.rgb ? flipRB(skin.data, 4, 1) : skin.data}], ["model", {t: 1, v: skin.slim ? 1 : 0}]], t.counted);
    if (cape) wear(m, "capes", "presetCape", "customCape", [["data", {t: 7, v: t.rgb ? flipRB(cape, 3, 0) : cape}]], t.counted);
    if (username && (t.user || t.name || !m.get("username") || !m.get("username").v)) m.set("username", {t: 8, v: username});
    if (username && t.user) localStorage.setItem(t.ns + ".username", toB64(new TextEncoder().encode(username)));
    if (username && t.name) localStorage.setItem("featherapp.name" + t.ns, username);
    let bytes = writeNBT(root);
    if (prof ? prof.gz : t.gz) bytes = await gzip(bytes);
    localStorage.setItem(t.ns + ".p", toB64(bytes));
  }
  /* takes the launcher's skin (or cape) back out of one client family's profile. Preset 0 is Steve, or no cape. */
  async function removeFrom(t, lists = "skins", preset = "presetSkin", custom = "customSkin") {
    let prof; try { prof = await readProfile(t.ns); } catch (e) { return; }
    if (!prof) return;
    const m = prof.root.v, list = m.get(lists);
    if (!list) return;
    const items = listOf(list);
    const i = items.findIndex(isOurs);
    if (i < 0) return;
    items.splice(i, 1);
    m.set(lists, listTag(items, list.t === 10));
    const cur = m.get(custom) ? m.get(custom).v : -1, pre = m.get(preset) ? m.get(preset).v : 0;
    if (pre === -1 && cur === i) { m.set(preset, {t: 3, v: 0}); m.set(custom, {t: 3, v: -1}); }
    else if (cur > i) m.set(custom, {t: 3, v: cur - 1});
    let bytes = writeNBT(prof.root);
    if (prof.gz) bytes = await gzip(bytes);
    localStorage.setItem(t.ns + ".p", toB64(bytes));
  }

  /* the launcher's own copy: {png: data URL of the 64x64 skin, slim, name, at}.
     "eag." so a signed-in player's skin follows them to other devices (js/account.js). */
  const KEY = "eag.skin", APPLIED = "featherapp.skinApplied";
  /* the cape, the same way: {png: data URL of the 64x32 cape, id (js/capes.js), name, at} */
  const CAPE = "eag.cape", CAPE_APPLIED = "nexus.capeApplied";
  const savedCape = () => { try { return JSON.parse(localStorage.getItem(CAPE) || "null"); } catch (e) { return null; } };
  async function capeCanvas(src) {
    const img = await loadImg(src), c = document.createElement("canvas"); c.width = 64; c.height = 32;
    c.getContext("2d").drawImage(img, 0, 0); return c;
  }
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } };
  async function fromSrc(src) { return to64(await loadImg(src)); }
  /* (re)writes the saved skin and cape into every profile */
  const launcherName = () => { try { return (localStorage.getItem("eag.name") || "").replace(/[^A-Za-z0-9_]/g, "_").slice(0, 16); } catch (e) { return ""; } };
  /* only: write just these targets (a client added since the skin was last written) */
  async function syncAll(rec, only) {
    rec = rec || saved();
    const cape = savedCape();
    if (!rec && !cape) return;
    const skin = rec && {data: rawSkin(await fromSrc(rec.png)), slim: rec.slim}, capeData = cape && rawCape(await capeCanvas(cape.png)), user = launcherName();
    for (const t of only || TARGETS) { try { await applyTo(t, skin, capeData, user); } catch (e) { console.warn("[skins]", t.ns, e); } }
    if (only) return;
    if (rec) localStorage.setItem(APPLIED, String(rec.at));
    if (cape) localStorage.setItem(CAPE_APPLIED, String(cape.at));
  }
  /* clients that play as "<ns>.username" (26.4), or that take the launcher's name (1.21.11), follow it whenever it changes */
  async function syncNames(force) { /* force: the player just renamed in the launcher, so every profile takes it */
    await chromium263();
    const user = launcherName();
    if (!user) return;
    const b64 = toB64(new TextEncoder().encode(user));
    for (const t of TARGETS) {
      if (t.session && localStorage.getItem("nexus.session" + t.ns) !== user) {
        localStorage.setItem(t.ns + ".username", b64);
        localStorage.setItem("nexus.session" + t.ns, user);
      }
      if (t.user) {
        if (localStorage.getItem(t.ns + ".username") === b64) continue;
        localStorage.setItem(t.ns + ".username", b64);
      } else {
        /* only when the launcher's name changes, so a name typed in the game stays until then */
        /* a client with no profile yet starts with the launcher's name even before a skin is picked */
        const fresh = localStorage.getItem(t.ns + ".p") === null;
        if (!force && !t.name && !fresh) continue;
        if (!force && t.name && !fresh && localStorage.getItem("featherapp.name" + t.ns) === user) continue;
        localStorage.setItem("featherapp.name" + t.ns, user);
      }
      const fresh = localStorage.getItem(t.ns + ".p") === null;
      let prof = null; try { prof = await readProfile(t.ns); } catch (e) {}
      /* 1.21.11 without a profile yet: start one, or it picks a random name */
      if (!prof && fresh) prof = {root: newRoot(user, t.counted), gz: t.gz};
      if (!prof) continue;
      prof.root.v.set("username", {t: 8, v: user});
      let bytes = writeNBT(prof.root);
      if (prof.gz) bytes = await gzip(bytes);
      localStorage.setItem(t.ns + ".p", toB64(bytes));
    }
  }
  /* Chromium 26.3 (WASM) keeps its name, skin and cape as files in the browser's private file storage. Written when the
     launcher's name, skin or cape changes, so what the player picks in the game stays until then. */
  const C263 = "featherapp.chromium263", C263_SKIN = SKIN_NAME.toLowerCase() + ".png"; /* the game only loads lower-case names */
  async function syncChromium263() {
    const rec = saved(), cape = savedCape(), user = launcherName(), name = /^\w{3,16}$/.test(user) ? user : "", want = name + "|" + (rec ? rec.at : "") + "|" + (cape ? cape.at : "");
    let done = ""; try { done = localStorage.getItem(C263) || "||"; } catch (e) { return; }
    if (want === done || !navigator.storage || !navigator.storage.getDirectory) return;
    let dir = await navigator.storage.getDirectory();
    const sub = async (d, n) => d.getDirectoryHandle(n, {create: true});
    const put = async (d, n, data) => { const w = await (await d.getFileHandle(n, {create: true})).createWritable(); await w.write(data); await w.close(); };
    for (const n of ["chromium", "game", "chromium"]) dir = await sub(dir, n);
    const [oldName, oldSkin, oldCape = ""] = done.split("|");
    if (name && name !== oldName) await put(dir, "profile.properties", "# Chromium: the name this player plays under offline\nname=" + name + "\n");
    if (rec && String(rec.at) !== oldSkin) {
      const skin = await sub(dir, "skin"), png = await (await fetch(rec.png)).blob();
      await put(await sub(skin, "library"), C263_SKIN, png);
      await put(skin, "skin.properties", "# Chromium: the skin this player wears\nskin=custom:" + C263_SKIN + "\n");
    } else if (!rec && oldSkin) {
      const skin = await sub(dir, "skin");
      await put(skin, "skin.properties", "# Chromium: the skin this player wears\nskin=default:wide/steve\n");
    }
    if (cape && String(cape.at) !== oldCape) await put(await sub(dir, "skin"), "cape.png", await (await fetch(cape.png)).blob());
    else if (!cape && oldCape) await (await sub(dir, "skin")).removeEntry("cape.png").catch(() => {}); /* already taken off in the game */
    localStorage.setItem(C263, want);
  }
  const chromium263 = () => syncChromium263().catch(e => console.warn("[skins] Chromium 26.3", e));
  async function setSkin(canvas, opt) {
    const rec = {png: canvas.toDataURL("image/png"), slim: !!opt.slim, name: opt.name || "", at: Date.now()};
    localStorage.setItem(KEY, JSON.stringify(rec));
    await syncAll(rec);
    await chromium263();
    return rec;
  }
  async function clearSkin() {
    localStorage.removeItem(KEY);
    for (const t of TARGETS) { try { await removeFrom(t); } catch (e) {} }
    localStorage.removeItem(APPLIED);
    await chromium263();
  }
  async function setCape(png, opt) {
    const rec = {png, id: opt.id || "", name: opt.name || "", v: opt.v, at: Date.now()};
    localStorage.setItem(CAPE, JSON.stringify(rec));
    await syncAll();
    await chromium263();
    return rec;
  }
  async function clearCape() {
    localStorage.removeItem(CAPE);
    for (const t of TARGETS) { try { await removeFrom(t, "capes", "presetCape", "customCape"); } catch (e) {} }
    localStorage.removeItem(CAPE_APPLIED);
    await chromium263();
  }
  /* every launcher page: if the skin or cape changed since it was last written (picked on another device and synced
     by sign-in, or removed there), bring the game profiles up to date. A skin picked inside a game stays picked
     until the skin here changes again. */
  const ready = (async () => {
    try {
      const rec = saved(), done = localStorage.getItem(APPLIED), cape = savedCape(), capeDone = localStorage.getItem(CAPE_APPLIED);
      if (!rec && done) await clearSkin();
      if (!cape && capeDone) await clearCape();
      if ((rec && done !== String(rec.at)) || (cape && capeDone !== String(cape.at))) await syncAll(rec);
      else if (rec || cape) { const missing = TARGETS.filter(t => localStorage.getItem(t.ns + ".p") === null); if (missing.length) await syncAll(rec, missing); }
      await syncNames();
    } catch (e) { console.warn("[skins]", e); }
  })();
  window.FSkins = {TARGETS, SKIN_NAME, readNBT, writeNBT, readProfile, to64, rawSkin, fromSrc, setSkin, setCape, syncAll, syncNames, clearSkin, clearCape, saved, savedCape, ready};
})();
