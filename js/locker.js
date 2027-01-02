/* ============================================================
   EAGLERCRAFT NEXUS: the Locker. The player in their room, and tabs for capes (js/capes.js), skins (the library is
   localStorage "nexus.skins") and the username. Picking something only tries it on. Save look keeps it: FSkins.setSkin and
   setCape write it into every game profile, and setName does the same for the username.
   ============================================================ */
(function () {
  const {$, $$, esc, load, save, ago, ICON, toast, openModal, closeModal, setName} = window.N;
  const F = window.FSkins, C = window.NXCapes;
  const LIB = "nexus.skins";
  const lib = () => load(LIB, []);
  const setLib = l => { try { localStorage.setItem(LIB, JSON.stringify(l)); return true; } catch (e) { toast("Your browser's storage is full. Delete a few skins first."); return false; } };
  const STARTERS = [["steve", "Steve", 0], ["alex", "Alex", 1], ["ari", "Ari", 1], ["efe", "Efe", 1], ["kai", "Kai", 1], ["makena", "Makena", 1], ["noor", "Noor", 1], ["sunny", "Sunny", 0], ["zuri", "Zuri", 0]];

  /* ---------- the player on a card: turned a little and lit from the front, from the thighs up ---------- */
  /* Plain 2D drawing, so a page of cards doesn't need the 3D viewer. Each part is a box: where it is (x, y, z from the feet, in skin
     pixels), its size, where its skin starts, and where its outer layer starts. In drawing order, the far ones first. */
  const TURN = .5, TILT = .16, UNIT = 14, FIG = {w: 21, h: 26.5, top: 33.6};
  function drawFigure(cv, img, slim) {
    const a = slim ? 3 : 4, g0 = cv.getContext("2d");
    cv.width = FIG.w * UNIT; cv.height = FIG.h * UNIT; g0.imageSmoothingEnabled = false;
    /* the skin as it looks on the front, the side and the top */
    const shade = (color, much) => {
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0);
      g.globalCompositeOperation = "source-atop"; g.globalAlpha = much; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
      return c;
    };
    const side = shade("#0a0212", .36), top = shade("#fff", .12);
    const ct = Math.cos(TURN), st = Math.sin(TURN), cp = Math.cos(TILT), sp = Math.sin(TILT);
    const at = (x, y, z) => [(FIG.w / 2 + x * ct + z * st) * UNIT, ((FIG.top - y) * cp + (z * ct - x * st) * sp) * UNIT];
    /* one side of a box: its top left, top right and bottom left corners, and its piece of the skin */
    const face = (pic, o, q, d, u, v, w, h) => {
      g0.setTransform((q[0] - o[0]) / w, (q[1] - o[1]) / w, (d[0] - o[0]) / h, (d[1] - o[1]) / h, o[0], o[1]);
      g0.drawImage(pic, u, v, w, h, 0, 0, w + .04, h + .04);
    };
    const box = (x, y, z, w, h, d, u, v, grow) => {
      const x0 = x - grow, x1 = x + w + grow, y0 = y - grow, y1 = y + h + grow, z0 = z - grow, z1 = z + d + grow;
      face(top, at(x0, y1, z0), at(x1, y1, z0), at(x0, y1, z1), u + d, v, w, d);
      face(side, at(x0, y1, z0), at(x0, y1, z1), at(x0, y0, z0), u, v + d, d, h);
      face(img, at(x0, y1, z1), at(x1, y1, z1), at(x0, y0, z1), u + d, v + d, w, h);
    };
    [[0, 0, -2, 4, 12, 4, 16, 48, 0, 48], [-4, 0, -2, 4, 12, 4, 0, 16, 0, 32], [4, 12, -2, a, 12, 4, 32, 48, 48, 48],
      [-4, 12, -2, 8, 12, 4, 16, 16, 16, 32], [-4 - a, 12, -2, a, 12, 4, 40, 16, 40, 32], [-4, 24, -4, 8, 8, 8, 0, 0, 32, 0]]
      .forEach(([x, y, z, w, h, d, u, v, u2, v2]) => { box(x, y, z, w, h, d, u, v, 0); box(x, y, z, w, h, d, u2, v2, d === 8 ? .5 : .25); });
    g0.setTransform(1, 0, 0, 1, 0, 0);
  }
  const imgOf = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("That file isn't a picture")); i.src = src; });
  /* slim (3px) arm skins leave x 54-55 of the right arm's back empty */
  function isSlim(c) { const px = c.getContext("2d").getImageData(54, 20, 2, 12).data; for (let i = 3; i < px.length; i += 4) if (px[i]) return false; return true; }

  /* ---------- the look: what's being tried on, until it's saved ---------- */
  /* draft holds only what was changed: skin {png, slim, name, id}, cape (its id, "" for none), name */
  let draft = {};
  const skinNow = () => draft.skin || F.saved();
  const capeSaved = () => { const c = F.savedCape(); return c ? c.id : ""; };
  const capeNow = () => "cape" in draft ? draft.cape : capeSaved();
  const nameNow = () => "name" in draft ? draft.name : N.S.name;
  function tryOn(change) {
    Object.assign(draft, change);
    const s = F.saved();
    if (draft.skin && s && s.png === draft.skin.png && !!s.slim === !!draft.skin.slim) delete draft.skin;
    if (draft.cape === capeSaved()) delete draft.cape;
    if (draft.name === N.S.name) delete draft.name;
    showCurrent(); paint();
  }
  $("#lkUndo").onclick = () => { draft = {}; showCurrent(); paint(); };
  $("#lkGo").onclick = async () => {
    const btns = $$("#lkSave button"); btns.forEach(b => b.disabled = true);
    const d = draft;
    try {
      if ("name" in d) { if (!await setName(d.name.trim())) { pickTab("name"); return; } delete d.name; }
      if (d.skin) { await keepSkin(d.skin); delete d.skin; }
      if ("cape" in d) { const c = C.find(d.cape); if (c) await keepCape(c); else await F.clearCape(); delete d.cape; }
      toast("Look saved");
    } catch (e) { console.warn("[locker]", e); toast("Couldn't save your look. Your browser's storage may be full."); }
    finally { btns.forEach(b => b.disabled = false); showCurrent(); paint(); N.paintMe(); }
  };
  const keepCape = c => F.setCape(C.texture(c).toDataURL("image/png"), {id: c.id, name: c.name, v: c.v});
  /* puts a skin on for good, and at the top of the library */
  async function keepSkin(s) {
    const rec = await F.setSkin(F.to64(await imgOf(s.png)), {slim: !!s.slim, name: s.name || ""});
    addToLib({...s, png: rec.png});
  }
  function addToLib(s) {
    const l = lib(), it = (s.id && l.find(x => x.id === s.id)) || l.find(x => x.png === s.png);
    if (it) { it.slim = !!s.slim; it.used = Date.now(); setLib(l); return it; }
    const n = {id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: s.name || "unnamed-" + (l.length + 1), png: s.png, slim: !!s.slim, at: Date.now(), used: Date.now(), fav: false};
    l.unshift(n); setLib(l); return n;
  }

  /* ---------- 3D viewer ---------- */
  /* the 3D viewer (~470 KB) loads the first time the Locker opens, not with the launcher,
     and stops drawing while another page is showing */
  let viewer = null, walk = false, svLoad = null, yaw = 0, turning = 0;
  const FRONT = -.41, BACK = Math.PI - .41;
  const loadViewer = () => svLoad || (svLoad = new Promise((ok, no) => {
    if (window.skinview3d) return ok();
    const s = document.createElement("script"); s.src = "vendor/skinview3d.bundle.js"; s.async = true;
    s.onload = ok; s.onerror = () => { svLoad = null; no(new Error("viewer didn't load")); };
    document.head.appendChild(s);
  }));
  /* The room (images/locker-room.webp) is a flat picture, 1344x756. The 3D camera is set up like the one the picture was drawn
     with: level, in the middle of the picture, with this field of view. The player's feet are at SPOT.x, SPOT.y in the picture and
     the player is SPOT.tall pixels high there. From SPOT they stand STEP.right and STEP.back
     Minecraft pixels away (back is toward the fire); .lk-tag in the CSS is placed to match, so move it too. Only the piece x, y, w, h of the picture is drawn, in #lkCanvas (.lk-room canvas in the CSS has the same numbers). */
  const ROOM = {w: 1344, h: 756, fov: 50}, SPOT = {x: 603, y: 655, tall: 440}, STEP = {right: 5, back: 4}, PIECE = {x: 360, y: 90, w: 480, h: 640};
  function initViewer(at) {
    if (viewer) { viewer.renderPaused = false; return; }
    if (!window.skinview3d) { loadViewer().then(() => { if (location.hash.startsWith("#locker")) initViewer(); }, () => {}); return; }
    const cv = $("#lkCanvas");
    try { viewer = new skinview3d.SkinViewer({canvas: cv, width: cv.clientWidth || 340, height: cv.clientHeight || 460}); }
    catch (e) { console.warn("[locker] no 3D", e); setFlat(true); retry3D(); return; }
    cv.addEventListener("webglcontextlost", () => { if (cv.isConnected) { setFlat(true); retry3D(); } });
    cv.addEventListener("webglcontextrestored", () => { if (cv.isConnected) setFlat(false); });
    viewer.background = null; viewer.autoRotate = false; viewer.controls.enabled = false;
    const cam = viewer.camera, perUnit = SPOT.tall / 32; /* a player is 32 units tall, feet at -16 */
    const away = ROOM.h / 2 / Math.tan(ROOM.fov * Math.PI / 360) / perUnit, eye = (SPOT.y - ROOM.h / 2) / perUnit - 16;
    viewer.fov = ROOM.fov;
    cam.position.set(0, eye, away); viewer.controls.target.set(0, eye, 0);
    const spotX = (SPOT.x - ROOM.w / 2) / perUnit;
    viewer.playerWrapper.position.set(spotX + STEP.right, 0, -STEP.back);
    const fit = () => {
      if (!cv.clientWidth) return;
      viewer.setSize(cv.clientWidth, cv.clientHeight);
      cam.aspect = ROOM.w / ROOM.h; cam.setViewOffset(ROOM.w, ROOM.h, PIECE.x, PIECE.y, PIECE.w, PIECE.h);
    };
    /* warm light from the room, and the fire behind the player */
    viewer.globalLight.color.set(0xffd9b8); viewer.globalLight.intensity = 2.5;
    viewer.cameraLight.color.set(0xffc492); viewer.cameraLight.intensity = .45;
    const fire = new viewer.cameraLight.constructor(0xff7a1c, 900, 0, 2);
    fire.position.set(spotX + 16, -6, -16); viewer.scene.add(fire);
    groundShadow(spotX + STEP.right, -STEP.back, away, eye, perUnit);
    fit(); new ResizeObserver(fit).observe(cv);
    setFlat(false);
    const on = id => $(id).getAttribute("aria-pressed") === "true", spin = on("#lkSpin"); /* a rebuilt viewer keeps what was switched on */
    face(at !== undefined ? at : tab === "skin" ? FRONT : BACK, true);
    viewer.autoRotate = spin; $("#lkSpin").setAttribute("aria-pressed", spin);
    if (walk) viewer.animation = new skinview3d.WalkingAnimation();
    viewer.playerObject.skin.setOuterLayerVisible(on("#lkLayer"));
    showCurrent();
  }
  /* The browser can take the 3D away at any time (its graphics process crashed, or too many pages use 3D), and the canvas turns
     white. Until it's back, #lkFlat shows the skin as a flat picture. The browser often gives the 3D back by itself. If it
     doesn't, the viewer is built again on a new canvas: a few times, then when the Locker or the tab is opened again. */
  let flat = false, tries = 0, retryAt = 0, flatJob = 0;
  const WAITS = [3000, 10000, 30000];
  function setFlat(on) { flat = on; $("#lkView").classList.toggle("flat", on); if (on) drawFlat(); else clearTimeout(retryAt); }
  function retry3D() { clearTimeout(retryAt); if (tries < WAITS.length) retryAt = setTimeout(rebuild, WAITS[tries++]); }
  function rebuild() {
    if (!flat || document.hidden || !location.hash.startsWith("#locker")) return; /* tried again when they're back */
    if (viewer) {
      cancelAnimationFrame(turning); yaw = viewer.playerWrapper.rotation.y;
      try { viewer.dispose(); } catch (e) { console.warn("[locker]", e); }
      viewer = null;
    }
    const old = $("#lkCanvas"), cv = old.cloneNode(); cv.removeAttribute("style"); old.replaceWith(cv);
    initViewer(yaw);
  }
  const reopen3D = () => { if (flat) { tries = 0; rebuild(); } };
  document.addEventListener("visibilitychange", reopen3D);
  /* the front or the back of the player, straight on, with the cape on the back */
  async function drawFlat() {
    const job = ++flatJob, rec = skinNow(), cape = C.find(capeNow()), back = facingBack(), slim = !!(rec && rec.slim);
    let img; try { img = await imgOf(rec ? rec.png : "images/skins/steve.png"); } catch (e) { return; }
    if (job !== flatJob) return;
    const cv = $("#lkFlat"), g = cv.getContext("2d"), U = 8, a = slim ? 3 : 4, outer = $("#lkLayer").getAttribute("aria-pressed") === "true";
    cv.width = 16 * U; cv.height = 32 * U; g.imageSmoothingEnabled = false;
    /* each part: where it is from the front, its size, its depth, and where its skin and outer layer start */
    [[4, 20, 4, 12, 4, 0, 16, 0, 32], [8, 20, 4, 12, 4, 16, 48, 0, 48], [4, 8, 8, 12, 4, 16, 16, 16, 32],
      [4 - a, 8, a, 12, 4, 40, 16, 40, 32], [12, 8, a, 12, 4, 32, 48, 48, 48], [4, 0, 8, 8, 8, 0, 0, 32, 0]]
      .forEach(([x, y, w, h, d, u, v, u2, v2]) => {
        const put = (u, v) => g.drawImage(img, u + (back ? 2 * d + w : d), v + d, w, h, (back ? 16 - x - w : x) * U, y * U, w * U, h * U);
        put(u, v); if (outer) put(u2, v2);
      });
    if (back && cape) { const pic = C.look(cape), k = pic.width / 64; g.drawImage(pic, k, k, 10 * k, 16 * k, 3 * U, 8 * U, 10 * U, 16 * U); }
  }
  /* What makes the player stand on the carpet and not float over it. #lkShadow is a flat canvas under the 3D one, covering the piece
     SHADE of the room picture. Each of its pixels is looked up on the floor (the same camera as the player's), and gets darker the
     closer it is to the feet: tight around them, and soft along a trail away from the fire. It's redrawn only when the player turns.
     The shoes also get darker toward the floor (feetDim), except while walking, when the legs swing out of it. */
  const SHADE = {x: 445, y: 570, w: 460, h: 170, scale: .5};
  let feetDim = null;
  function groundShadow(x, z, away, eye, perUnit) {
    const cv = $("#lkShadow"), g = cv.getContext("2d"), w = cv.width = SHADE.w * SHADE.scale, h = cv.height = SHADE.h * SHADE.scale;
    const pic = g.createImageData(w, h), px = pic.data, focal = away * perUnit, high = eye + 16;
    const ax = -.16, az = .987, LONG = 13, STEPS = 13; /* away from the fire, and how far the trail goes */
    const soft = (d, r) => { const t = d >= r ? 0 : 1 - d / r; return t * t * (3 - 2 * t); };
    let last = null;
    const draw = yaw => {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      /* how far a spot on the floor is from the feet, a box hw by hd to each side that turns with the player */
      const far = (dx, dz, hw, hd) => { const a = Math.max(0, Math.abs(dx * c - dz * s) - hw), b = Math.max(0, Math.abs(dx * s + dz * c) - hd); return Math.sqrt(a * a + b * b); };
      for (let j = 0, o = 0; j < h; j++) {
        const dist = high * focal / (SHADE.y + (j + .5) / SHADE.scale - ROOM.h / 2), dz = away - dist - z;
        for (let i = 0; i < w; i++, o += 4) {
          const dx = (SHADE.x + (i + .5) / SHADE.scale - ROOM.w / 2) * dist / focal - x, d = far(dx, dz, 4, 2);
          let trail = 0;
          for (let k = 0; k <= STEPS; k++) {
            const t = k / STEPS, v = (1 - t) * soft(far(dx - ax * LONG * t, dz - az * LONG * t, 4 + t, 2), 1 + 5 * t);
            if (v > trail) trail = v;
          }
          px[o] = 8; px[o + 3] = 255 * (1 - (1 - .8 * soft(d, 1.3)) * (1 - .35 * soft(d, 5)) * (1 - .62 * trail));
        }
      }
      g.putImageData(pic, 0, 0);
    };
    const part = viewer.playerObject.skin.body.innerLayer, Mesh = part.constructor, Box = part.geometry.constructor, Mat = [].concat(part.material)[0].constructor;
    part.onBeforeRender = () => { const yaw = viewer.playerWrapper.rotation.y; if (yaw !== last) draw(last = yaw); };
    feetDim = new viewer.playerWrapper.constructor(); viewer.playerWrapper.add(feetDim);
    [1.2, 2.2, 3.4, 5].forEach((tall, i) => {
      const m = new Mesh(new Box(8.12 - i * .02, tall, 4.12 - i * .02), new Mat({color: 0x000000, roughness: 1, metalness: 0, transparent: true, opacity: .16, depthWrite: false}));
      m.position.y = -16 + tall / 2; m.renderOrder = 10 + i; feetDim.add(m);
    });
    feetDim.visible = !walk;
  }
  /* turns the player (not the camera: the room stays still) */
  function face(to, now) {
    cancelAnimationFrame(turning); yaw = to;
    if (flat) { if (viewer) viewer.playerWrapper.rotation.y = to; drawFlat(); return; }
    if (!viewer) return;
    if (viewer.autoRotate) { viewer.autoRotate = false; $("#lkSpin").setAttribute("aria-pressed", false); }
    const r = viewer.playerWrapper.rotation, from = r.y, full = Math.PI * 2;
    if (now || matchMedia("(prefers-reduced-motion: reduce)").matches) { r.y = to; return; }
    let by = (to - from) % full; if (by > Math.PI + .01) by -= full; if (by < -Math.PI - .01) by += full;
    const t0 = performance.now();
    const step = t => { const p = Math.max(0, Math.min(1, (t - t0) / 420)), e = 1 - Math.pow(1 - p, 3); r.y = from + by * e; if (p < 1) turning = requestAnimationFrame(step); };
    turning = requestAnimationFrame(step);
  }
  const facingBack = () => Math.cos(viewer ? viewer.playerWrapper.rotation.y : yaw) < 0;
  $("#lkTurn").onclick = () => face(facingBack() ? FRONT : BACK);
  const view = $("#lkView"); let drag = null;
  view.addEventListener("pointerdown", e => { if (!viewer || flat || e.button || e.target.closest("button")) return; cancelAnimationFrame(turning); drag = e.clientX; view.setPointerCapture(e.pointerId); });
  view.addEventListener("pointermove", e => { if (drag === null || !viewer) return; viewer.playerWrapper.rotation.y += (e.clientX - drag) * .012; drag = e.clientX; });
  ["pointerup", "pointercancel"].forEach(k => view.addEventListener(k, () => { drag = null; }));
  function showCurrent() {
    $("#lkTag").textContent = nameNow();
    if (flat) drawFlat();
    if (!viewer) return;
    const rec = skinNow(), cape = C.find(capeNow());
    viewer.loadSkin(rec ? rec.png : "images/skins/steve.png", {model: rec && rec.slim ? "slim" : "default"});
    viewer.loadCape(cape ? C.look(cape) : null);
  }

  /* ---------- tabs ---------- */
  let tab = "capes";
  function pickTab(t) {
    const turn = t !== tab && t !== "name"; tab = t;
    $$("#lkTabs button").forEach(b => { const on = b.dataset.t === t; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; $("#lkP-" + b.dataset.t).hidden = !on; });
    $(".lk-box").scrollTop = 0;
    if (turn) face(t === "skin" ? FRONT : BACK); /* the cape is on the back */
  }
  $("#lkTabs").onclick = e => { const b = e.target.closest("[data-t]"); if (b) pickTab(b.dataset.t); };
  $("#lkTabs").onkeydown = e => {
    const d = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (!d) return;
    const all = $$("#lkTabs button"), b = all[(all.findIndex(x => x.dataset.t === tab) + d + all.length) % all.length];
    pickTab(b.dataset.t); b.focus();
  };

  /* ---------- capes ---------- */
  $("#lkCapes").innerHTML = C.list.map(c => `<button type="button" data-c="${c.id}" title="${esc(c.name)}" aria-label="${esc(c.name)} cape"><canvas></canvas><span>${esc(c.name)}</span></button>`).join("") + `<button type="button" data-c=""><i></i><span>None</span></button>`;
  {
    const none = [...new Set((window.ALL_VERSIONS || []).filter(v => v.noCape || v.syncs !== "full").map(v => v.ver))];
    $("#lkCapeNote").textContent = "Your cape goes into the games before they start" + (none.length ? `. These versions can't show it: ${none.join(", ")}.` : ".");
  }
  const drawCape = c => C.front(c, $(`#lkCapes [data-c="${c.id}"] canvas`));
  C.list.forEach(drawCape);
  /* the detailed pictures, when they're in; without them the small ones stay */
  C.list.filter(c => c.hd).forEach(c => C.load(c).then(() => { drawCape(c); if (capeNow() === c.id) showCurrent(); }).catch(() => {}));
  $("#lkCapes").onclick = e => { const b = e.target.closest("[data-c]"); if (!b) return; tryOn({cape: b.dataset.c}); if (!facingBack()) face(BACK); };

  /* ---------- rows ---------- */
  function card(it, cur) {
    return `<div class="sk ${cur ? "cur" : ""}" data-id="${esc(it.id)}" title="Use ${esc(it.name)}"><span class="star ${it.fav ? "on" : ""}" data-star>★</span><button class="del" data-del title="Delete">${ICON.trash}</button>
      <canvas data-png="${esc(it.id)}"></canvas><span class="nm"><span>${esc(it.name)}</span><span>${esc(short(it.at))}</span></span></div>`;
  }
  const short = t => { const d = Math.floor((Date.now() - t) / 86400000); return d < 1 ? "today" : d + "d"; };
  const starterPng = {};
  function markStarter() {
    const cur = skinNow();
    $$("#lkStarters .sk").forEach(b => { const on = cur ? cur.png === starterPng[b.dataset.s] : b.dataset.s === "steve"; b.classList.toggle("cur", on); b.setAttribute("aria-pressed", on); });
  }
  function row(el, items) {
    const cur = skinNow();
    el.innerHTML = items.map(it => card(it, cur && cur.png === it.png)).join("");
    el.querySelectorAll("canvas[data-png]").forEach(async cv => { const it = items.find(x => x.id === cv.dataset.png); try { drawFigure(cv, await imgOf(it.png), it.slim); } catch (e) {} });
  }
  function paint() {
    const l = lib(), favs = l.filter(x => x.fav);
    $("#lkFavBox").hidden = !favs.length; $("#lkLatBox").hidden = !l.length;
    markStarter();
    row($("#lkFav"), favs);
    row($("#lkLatest"), [...l].sort((a, b) => (b.used || b.at) - (a.used || a.at)));
    if (document.activeElement !== $("#lkName")) $("#lkName").value = nameNow();
    $$("#lkCapes button").forEach(b => b.setAttribute("aria-pressed", b.dataset.c === capeNow()));
    const rec = skinNow(); $("#lkModel").title = "Model: " + (rec && rec.slim ? "Slim" : "Wide") + " (click to switch)";
    $("#lkSave").hidden = !Object.keys(draft).length;
  }
  const rowClick = async e => {
    const c = e.target.closest(".sk[data-id]"); if (!c) return;
    const l = lib(), it = l.find(x => x.id === c.dataset.id); if (!it) return;
    if (e.target.closest("[data-star]")) { it.fav = !it.fav; setLib(l); paint(); return; }
    if (e.target.closest("[data-del]")) {
      setLib(l.filter(x => x !== it));
      if (draft.skin && draft.skin.png === it.png) { delete draft.skin; showCurrent(); }
      const cur = F.saved(); if (cur && cur.png === it.png) { await F.clearSkin(); showCurrent(); N.paintMe(); toast("Skin deleted. Games go back to their default skin."); } else toast("Skin deleted");
      paint(); return;
    }
    tryOn({skin: {png: it.png, slim: it.slim, name: it.name, id: it.id}});
  };
  $("#lkFav").onclick = rowClick; $("#lkLatest").onclick = rowClick;

  /* ---------- upload ---------- */
  function uploadPopup(file) {
    const fr = new FileReader();
    fr.onload = async () => {
      let c; try { c = F.to64(await imgOf(fr.result)); } catch (err) { toast(err.message || "Couldn't open that skin"); return; }
      let slim = isSlim(c);
      const box = openModal(`<div class="up-pop up-skin"><button class="modal-x" data-close>${ICON.x}</button>
        <div class="up-prev"><canvas id="upCv"></canvas></div>
        <div class="up-f"><label>Name</label><input type="text" id="upName" maxlength="24" placeholder="unnamed-${lib().length + 1}" value="${esc(file.name.replace(/\.[^.]+$/, "").slice(0, 24))}">
          <label>File</label><input type="text" value="${esc(file.name)}" disabled>
          <label>Player Model</label>
          <div class="rr"><label class="radio"><input type="radio" name="upM" value="0" ${slim ? "" : "checked"}>Wide</label><label class="radio"><input type="radio" name="upM" value="1" ${slim ? "checked" : ""}>Slim</label>
          <button class="btn btn-green" id="upSave"><svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg>Add skin</button></div></div></div>`);
      const prev = () => drawFigure($("#upCv", box), c, slim); prev();
      box.querySelectorAll("input[name=upM]").forEach(r => r.onchange = () => { slim = r.value === "1"; prev(); });
      $("#upSave", box).onclick = () => { const nm = $("#upName", box).value.trim() || "unnamed-" + (lib().length + 1); closeModal(); const it = addToLib({png: c.toDataURL("image/png"), slim, name: nm}); tryOn({skin: {...it, slim}}); };
    };
    fr.readAsDataURL(file);
  }
  $("#lkFile").onchange = e => { if (e.target.files[0]) uploadPopup(e.target.files[0]); e.target.value = ""; };
  const drop = $("#lkDrop");
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) uploadPopup(f); });

  /* ---------- from a Java player's name ---------- */
  $("#lkFetch").onsubmit = async e => {
    e.preventDefault();
    const name = $("#lkFetchName").value.trim(), btn = $("#lkFetch button");
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) { toast("Type a Minecraft Java player name"); return; }
    btn.disabled = true; btn.textContent = "Getting…";
    let img = null;
    for (const u of ["https://mc-heads.net/skin/", "https://minotar.net/skin/"]) {
      try { const r = await fetch(u + encodeURIComponent(name)); if (!r.ok) continue; img = await imgOf(URL.createObjectURL(await r.blob())); break; } catch (err) {}
    }
    btn.disabled = false; btn.textContent = "Get skin";
    if (!img) { toast("Couldn't find that player's skin"); return; }
    try { const c = F.to64(img); const it = addToLib({png: c.toDataURL("image/png"), slim: img.height === 64 && isSlim(c), name}); tryOn({skin: {...it}}); $("#lkFetchName").value = ""; } catch (err) { toast(err.message); }
  };

  /* ---------- starters ---------- */
  $("#lkStarters").innerHTML = STARTERS.map(s => `<button type="button" class="sk" data-s="${s[0]}" title="Try on ${s[1]}"><canvas></canvas><span class="nm"><span>${s[1]}</span></span></button>`).join("");
  STARTERS.forEach(async s => {
    try { const img = await imgOf(`images/skins/${s[0]}.png`); drawFigure($(`#lkStarters [data-s=${s[0]}] canvas`), img, !!s[2]); starterPng[s[0]] = F.to64(img).toDataURL("image/png"); markStarter(); } catch (e) {}
  });
  $("#lkStarters").onclick = async e => {
    const b = e.target.closest("[data-s]"); if (!b) return;
    const s = STARTERS.find(x => x[0] === b.dataset.s);
    tryOn({skin: {png: F.to64(await imgOf(`images/skins/${s[0]}.png`)).toDataURL("image/png"), slim: !!s[2], name: s[1]}});
  };

  /* ---------- viewer buttons ---------- */
  $("#lkWalk").onclick = () => { if (!viewer) return; walk = !walk; viewer.animation = walk ? new skinview3d.WalkingAnimation() : null; feetDim.visible = !walk; $("#lkWalk").setAttribute("aria-pressed", walk); };
  $("#lkSpin").onclick = () => { if (!viewer) return; cancelAnimationFrame(turning); viewer.autoRotate = !viewer.autoRotate; $("#lkSpin").setAttribute("aria-pressed", viewer.autoRotate); };
  $("#lkLayer").onclick = () => { if (!viewer) return; const on = $("#lkLayer").getAttribute("aria-pressed") !== "true"; viewer.playerObject.skin.setOuterLayerVisible(on); $("#lkLayer").setAttribute("aria-pressed", on); if (flat) drawFlat(); };
  $("#lkModel").onclick = () => {
    const rec = skinNow(); if (!rec) { toast("Pick a skin first"); return; }
    tryOn({skin: {...rec, slim: !rec.slim}});
  };
  $("#lkDown").onclick = () => { const rec = skinNow(); const a = document.createElement("a"); a.href = rec ? rec.png : "images/skins/steve.png"; a.download = ((rec && rec.name) || "skin") + ".png"; a.click(); };

  /* ---------- username ---------- */
  $("#lkName").oninput = () => tryOn({name: $("#lkName").value});
  $("#lkName").onkeydown = e => { if (e.key === "Enter" && "name" in draft) $("#lkGo").click(); };

  /* a saved cape that has been redrawn since gets its new picture, here and in the games */
  F.ready.then(async () => { const s = F.savedCape(), c = s && C.find(s.id); if (c && c.v !== s.v) { await keepCape(c); showCurrent(); } }).catch(e => console.warn("[locker]", e));
  /* the current skin is in the library too (e.g. one picked before the library existed) */
  F.ready.then(() => { const rec = F.saved(); if (rec && !lib().some(x => x.png === rec.png)) { const l = lib(); l.unshift({id: "cur" + rec.at, name: rec.name || "my-skin", png: rec.png, slim: rec.slim, at: rec.at, used: rec.at}); setLib(l); } });

  addEventListener("nexus:view", e => {
    if (e.detail === "locker") { tries = 0; if (flat) reopen3D(); else initViewer(); showCurrent(); paint(); }
    else if (viewer) viewer.renderPaused = true;
  });
  addEventListener("nexus:profile", () => { if (location.hash.startsWith("#locker")) { showCurrent(); paint(); } });
  pickTab(tab);
  if (location.hash.startsWith("#locker")) { paint(); initViewer(); showCurrent(); }
})();
