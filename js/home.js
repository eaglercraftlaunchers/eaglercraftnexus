/* ============================================================
   EAGLERCRAFT NEXUS: the player on Home, in 3D, standing in the scene.
   The scene (images/home-platform.webp) is the picture Vardhika picked. Its camera was worked out from the blocks on the round
   platform, and the 3D camera here is the same one (PICTURE.cam), so the player stands on the steps in front of it, where
   Vardhika put them. They're drawn 1.5 times as big as its blocks: those steps are half blocks, so at their real size a player
   looks tiny. Only the piece of the picture around them is drawn, in #hsCanvas (.hs #hsCanvas in the
   CSS has the same numbers, and .hs-sh is the shadow).
   Once a lobby has been saved from the server played most (js/lobby-save.js), it's the scene instead, drawn in 3D (js/lobby.js)
   with a camera of its own (LOBBY).
   Pointing at the player brings it all a bit closer (.near). Dragging them turns them, and clicking opens the Locker.
   ============================================================ */
(function () {
  const {$} = window.N, F = window.FSkins, C = window.NXCapes;
  const BLOCK = 16; /* a player is 32 units tall: two blocks */
  /* cam: blocks behind the player, above their feet and to their side, and degrees. piece: what #hsCanvas shows, x: where the player
     is, head: how far down their face is, all in parts of the picture. face: turned to the camera. scene, player: how much Play grows them */
  const PICTURE = {cam: {back: 12.4, up: 5.813, side: .673, pitch: 15.58, fov: 30.97}, piece: {x: .44, y: .48, w: .22, h: .38}, x: .5506, head: .585, face: -.054, scene: 3, player: 3.9};
  const LOBBY = {cam: {back: 8.2, up: 4.05, side: 0, pitch: 12.2, fov: 40}, piece: {x: .36, y: .42, w: .28, h: .52}, x: .5, head: .583, face: 0, scene: 2.3, player: 3.2};
  const PIC = {w: 1600, h: 900}, FRONT = -.32, calm = matchMedia("(prefers-reduced-motion: reduce)");
  let cv = $("#hsCanvas"); const box = $("#homeIn");
  const here = () => $(".view-home").classList.contains("on");
  let viewer = null, tries = 0, lost = false, seen = null, glow = null, bright = null, now = PICTURE;

  async function start() {
    scene();
    if (viewer) { viewer.renderPaused = false; dress(); return; }
    if (tries > 3) return;
    try { await Promise.all([N.load3D(), F.ready]); } catch (e) { return; }
    if (viewer || !here()) return;
    try { build(); } catch (e) { tries++; viewer = null; fresh(); console.warn("[home] no 3D here", e); return; } /* no WebGL: the scene without the player */
    await dress();
    if (viewer && !lost) { $("#hs").classList.add("ready"); enter(); }
  }
  /* ---------- opening Nexus: the player walks in from the right, then the picture comes a bit closer ----------
     Once, the first time they're on Home. Without it (reduced motion) the picture just stays as it is. The three things that are
     the player move together over the scene: the 3D, the shadow and the name. */
  const CLOSER = 1.07;
  let opened = false, walk = null;
  const middle = () => { $("#hs").style.transformOrigin = `${now.x * 100}% ${now.head * 100}%`; };
  function enter() {
    if (opened) return; opened = true;
    const hs = $("#hs"), bg = $(".home-bg");
    if (calm.matches || document.hidden || !here() || zooming || !hs.animate) return;
    const tall = hs.offsetHeight * (now === PICTURE ? .3 : .42), far = bg.clientWidth - hs.offsetLeft - hs.offsetWidth * now.x + tall * .5;
    const steps = Math.min(7, Math.max(4, Math.round(far / tall / .8))), time = steps * Math.PI / 8 * 1000; /* ends with the feet together */
    const wrap = viewer.playerWrapper.rotation, from = `${far}px ${now === PICTURE ? far * -.06 : 0}px`; /* along the steps */
    wrap.y = -1.3; viewer.animation = new skinview3d.WalkingAnimation(); middle();
    const all = [cv, $(".hs-sh"), $("#hsTag")].map(e => e.animate([{translate: from}, {translate: "0px 0px"}], {duration: time, fill: "backwards"}));
    let closer = null;
    const stop = () => { /* there, or Play was pressed before */
      if (walk !== stop) return; walk = null; clearTimeout(t1);
      all.forEach(a => a.cancel()); viewer.animation = new skinview3d.IdleAnimation(); hs.style.transform = `scale(${CLOSER})`;
    };
    walk = stop; walk.skip = () => { stop(); wrap.y = FRONT; if (closer) closer.cancel(); };
    const t1 = setTimeout(() => {
      stop(); closer = hs.animate([{transform: "none"}, {transform: `scale(${CLOSER})`}], {duration: 1100, easing: "cubic-bezier(.45,0,.2,1)"});
      const t0 = performance.now(), turn = t => { if (drag || zooming) return; const p = Math.min(1, Math.max(0, (t - t0) / 380)); wrap.y = -1.3 + (FRONT + 1.3) * (p * p * (3 - 2 * p)); if (p < 1) requestAnimationFrame(turn); };
      requestAnimationFrame(turn);
    }, time);
  }
  /* A browser can take the 3D away at any time (its graphics were reset, or too many pages use them), which leaves a white
     box. So the player is hidden until it's given back. If that takes too long, they're built again in a new canvas. */
  function fresh() { const c = cv.cloneNode(); c.removeAttribute("style"); cv.replaceWith(c); cv = c; worn = ""; }
  function watch(c) {
    c.addEventListener("webglcontextlost", () => {
      if (c !== cv) return;
      lost = true; $("#hs").classList.remove("ready");
      setTimeout(() => {
        if (!lost || c !== cv) return;
        try { viewer.dispose(); } catch (e) {}
        if (seen) seen.disconnect();
        viewer = null; lost = false; tries++; fresh();
        if (here()) start();
      }, 4000);
    });
    c.addEventListener("webglcontextrestored", () => { if (c === cv) { lost = false; $("#hs").classList.add("ready"); } });
  }
  function build() {
    watch(cv);
    viewer = new skinview3d.SkinViewer({canvas: cv, width: cv.clientWidth || 300, height: cv.clientHeight || 300});
    viewer.background = null; viewer.autoRotate = false; viewer.controls.enabled = false;
    aim(); seen = new ResizeObserver(aim); seen.observe(cv);
    /* the sunset behind them */
    glow = new viewer.cameraLight.constructor(0xff9a45, 1500, 0, 2);
    glow.position.set(-26, 20, -32); viewer.scene.add(glow);
    light();
    viewer.playerWrapper.rotation.y = FRONT;
    if (!calm.matches) viewer.animation = new skinview3d.IdleAnimation();
  }
  function aim() {
    if (!viewer) return;
    /* skinview3d writes the size on the canvas itself, which would stop it from following the page */
    const loose = () => { cv.style.width = cv.style.height = ""; };
    loose(); if (!cv.clientWidth) return;
    const c = now.cam, p = now.piece, cam = viewer.camera, x = -c.side * BLOCK, y = c.up * BLOCK - 16, z = c.back * BLOCK, far = 100, a = c.pitch * Math.PI / 180;
    viewer.setSize(cv.clientWidth, cv.clientHeight); loose(); viewer.fov = c.fov;
    cam.position.set(x, y, z); viewer.controls.target.set(x, y - Math.sin(a) * far, z - Math.cos(a) * far); viewer.controls.update();
    cam.aspect = PIC.w / PIC.h; cam.setViewOffset(PIC.w, PIC.h, p.x * PIC.w, p.y * PIC.h, p.w * PIC.w, p.h * PIC.h);
  }
  function light() {
    glow.visible = bright === null;
    if (bright !== null) { /* in a lobby: plain white, as bright as the lobby is there */
      viewer.globalLight.color.set(0xffffff); viewer.globalLight.intensity = .5 + 2.3 * bright;
      viewer.cameraLight.color.set(0xffffff); viewer.cameraLight.intensity = .5 * bright;
      return;
    }
    viewer.globalLight.color.set(0xd9c4d6); viewer.globalLight.intensity = 2.15;
    viewer.cameraLight.color.set(0xe8d4e6); viewer.cameraLight.intensity = .4;
  }
  /* ---------- the lobby of the server played most ---------- */
  async function scene() {
    try { bright = await NLobby.show(LOBBY.cam); } catch (e) { bright = null; console.warn("[home] no lobby", e); }
    now = bright === null ? PICTURE : LOBBY; middle();
    if (viewer) { aim(); light(); }
  }
  try { new BroadcastChannel("nexus-lobby").addEventListener("message", () => { if (here() && !zooming) scene(); }); } catch (e) {}
  addEventListener("nexus:lobbylost", () => { bright = null; now = PICTURE; middle(); if (viewer) { aim(); light(); } setTimeout(() => { if (here() && !zooming) scene(); }, 3000); });
  /* the pointer moves the camera a little round the player, so it's clear that it's 3D */
  let want = 0, turned = 0, moving = false;
  const settle = () => {
    turned += (want - turned) * .09; moving = Math.abs(want - turned) > .0004 && here() && !zooming;
    if (!zooming) NLobby.move(turned, 0);
    if (moving) requestAnimationFrame(settle);
  };
  addEventListener("pointermove", e => {
    if (!NLobby.on || calm.matches || zooming || e.pointerType === "touch" || !here()) return;
    want = (e.clientX / innerWidth - .5) * .09; if (!moving) { moving = true; requestAnimationFrame(settle); }
  });

  /* the skin and cape saved in the Locker */
  let worn = "";
  async function dress() {
    const s = F.saved(), k = F.savedCape(), cape = k && C.find(k.id), now = JSON.stringify([s && s.at, s && s.png.length, s && s.slim, cape && cape.id]);
    if (now === worn) return;
    worn = now;
    try { await viewer.loadSkin(s ? s.png : "images/skins/steve.png", {model: s && s.slim ? "slim" : "default"}); } catch (e) { worn = ""; }
    viewer.loadCape(cape ? C.look(cape) : null);
    if (cape && cape.hd) C.load(cape).then(() => { if (worn === now) viewer.loadCape(C.look(cape)); }).catch(() => {});
  }

  /* ---------- pressing Play: the camera flies into the player's face, and the game fades in behind it ----------
     Nexus's own animation. js/game.js calls it when the game's page is added, and the game loads under it the whole time: Home
     only stays on top (.zoom in the CSS) until it's all black. The player grows faster than the scene, so it looks like
     moving through it. Skipped with reduced motion, and when there's no 3D player to fly to. */
  const TIME = 1150;
  let zooming = false;
  N.zoomIn = () => {
    const view = $(".view-home"), hs = $("#hs"), bg = $(".home-bg");
    if (zooming || !viewer || lost || calm.matches || document.hidden || !here() || !hs.classList.contains("ready") || !view.animate) return;
    if (walk) walk.skip();
    /* when it's still a bit closer because the mouse was on the player, it flies on from there */
    const near = parseFloat(getComputedStyle(hs).scale) || 1; hs.style.transition = "none"; hs.style.scale = near; hs.classList.remove("near");
    zooming = true; drag = null; box.classList.remove("turn", "turning");
    const was = viewer.pixelRatio, wrap = viewer.playerWrapper.rotation, full = Math.PI * 2, from = wrap.y - Math.round(wrap.y / full) * full;
    viewer.pixelRatio = now === PICTURE ? Math.min(5, devicePixelRatio * 4) : Math.min(3, devicePixelRatio * 2); /* sharp from close by */
    viewer.renderPaused = false;
    /* the face goes to the middle of the page */
    const at = now, p = at.piece, dx = bg.clientWidth / 2 - hs.offsetLeft - hs.offsetWidth * at.x, dy = bg.clientHeight / 2 - hs.offsetTop - hs.offsetHeight * at.head;
    const time = TIME, ease = "cubic-bezier(.62,0,.5,1)";
    hs.style.transformOrigin = `${at.x * 100}% ${at.head * 100}%`; cv.style.transformOrigin = `${(at.x - p.x) / p.w * 100}% ${(at.head - p.y) / p.h * 100}%`;
    view.classList.add("zoom");
    const keep = {duration: time, easing: ease, fill: "forwards"}, gone = {duration: time * .28, easing: "ease-out", fill: "forwards"};
    const all = [
      hs.animate([{transform: hs.style.transform || "none"}, {transform: `translate(${dx / near}px,${dy / near}px) scale(${at.scene})`}], keep),
      cv.animate([{transform: "none"}, {transform: `scale(${at.player})`}], keep),
      box.animate([{opacity: 1}, {opacity: 0}], gone),
      $("#hsTag").animate([{opacity: 1}, {opacity: 0}], gone)
    ];
    /* it goes black on the way in, and the game comes out of the black */
    const dark = document.createElement("div"); dark.className = "zoom-dark"; view.after(dark);
    dark.animate([{opacity: 0}, {opacity: 0, offset: .4, easing: "ease-in"}, {opacity: 1, offset: .9}, {opacity: 1}], {duration: time, fill: "forwards"});
    const t0 = performance.now(), turn = t => { if (!zooming) return; const p = Math.min(1, Math.max(0, (t - t0) / time / .6)); wrap.y = from + (at.face - from) * (p * p * (3 - 2 * p));
      /* the lobby's camera really flies there, as fast as the player grows */
      if (NLobby.on) NLobby.move(turned, 1 - 1 / (new DOMMatrix(getComputedStyle(cv).transform).a || 1));
      if (p < 1 || NLobby.on) requestAnimationFrame(turn); };
    requestAnimationFrame(turn);
    /* a timer, because animations don't end while the tab is hidden */
    setTimeout(() => {
      dark.animate([{opacity: 1}, {opacity: 0}], {duration: 650, easing: "ease-out", fill: "forwards"}); setTimeout(() => dark.remove(), 680);
      zooming = false; view.classList.remove("zoom"); all.forEach(a => a.cancel()); hs.style.transition = hs.style.scale = "";
      viewer.pixelRatio = was; wrap.y = FRONT; viewer.renderPaused = !here();
      if (NLobby.on) NLobby.move(turned, 0);
    }, time + 30);
  };

  /* .home-in lies over the scene, so it gets the pointer */
  let drag = null;
  const onPlayer = e => {
    if (!viewer || walk || e.target.closest("button,a,.nf,.pc,.launch-wrap")) return false;
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    return x > .28 && x < .72 && y > .2 && y < .86;
  };
  const point = (on, mouse) => { box.classList.toggle("turn", on); $("#hs").classList.toggle("near", on && mouse && !zooming); };
  box.addEventListener("pointermove", e => {
    if (drag) { viewer.playerWrapper.rotation.y += (e.clientX - drag.x) * .012; drag.far += Math.abs(e.clientX - drag.x); drag.x = e.clientX; }
    else point(onPlayer(e), e.pointerType !== "touch");
  });
  box.addEventListener("pointerleave", () => { if (!drag) point(false); });
  box.addEventListener("pointerdown", e => {
    if (e.button || !onPlayer(e)) return;
    drag = {x: e.clientX, far: 0}; box.classList.add("turning"); box.setPointerCapture(e.pointerId);
  });
  const end = open => () => { if (!drag) return; const still = drag.far < 5; drag = null; box.classList.remove("turning"); if (open && still) location.hash = "#locker"; };
  box.addEventListener("pointerup", end(true)); box.addEventListener("pointercancel", end(false));

  addEventListener("nexus:view", e => { if (e.detail === "home") { start(); return; } point(false); if (viewer && !zooming) viewer.renderPaused = true; });
  addEventListener("nexus:profile", () => { if (viewer) dress(); });
  if (here()) start();
})();
