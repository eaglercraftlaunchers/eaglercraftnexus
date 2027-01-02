/* ============================================================
   EAGLERCRAFT NEXUS: the player on Home, in 3D, standing in the scene.
   The scene (images/home.webp, and home-light.webp for light mode) is a flat picture drawn by scripts/home-scene.py. The 3D
   camera here is the one it was drawn with (CAM), so the player stands on its floor. Only the piece PIECE of the picture is
   drawn, in #hsCanvas (.hs canvas in the CSS has the same numbers, and .hs-sh is the shadow).
   Dragging the player turns them, and clicking opens the Locker.
   ============================================================ */
(function () {
  const {$} = window.N, F = window.FSkins, C = window.NXCapes;
  const BLOCK = 16; /* a player is 32 units tall: two blocks */
  const CAM = {back: 8.2, up: 4.05, pitch: 12.2, fov: 40}, PIC = {w: 1600, h: 900}, PIECE = {x: .36, y: .42, w: .28, h: .52};
  const FRONT = -.32, calm = matchMedia("(prefers-reduced-motion: reduce)");
  const cv = $("#hsCanvas"), box = $("#homeIn");
  const here = () => $(".view-home").classList.contains("on");
  let viewer = null, failed = false;

  async function start() {
    if (viewer) { viewer.renderPaused = false; dress(); return; }
    if (failed) return;
    try { await Promise.all([N.load3D(), F.ready]); } catch (e) { return; }
    if (viewer || !here()) return;
    try { build(); } catch (e) { failed = true; console.warn("[home] no 3D here", e); return; } /* no WebGL: the scene without the player */
    await dress();
    $("#hs").classList.add("ready");
  }
  function build() {
    viewer = new skinview3d.SkinViewer({canvas: cv, width: cv.clientWidth || 300, height: cv.clientHeight || 300});
    viewer.background = null; viewer.autoRotate = false; viewer.controls.enabled = false;
    const cam = viewer.camera, y = CAM.up * BLOCK - 16, z = CAM.back * BLOCK, far = 100, a = CAM.pitch * Math.PI / 180;
    viewer.fov = CAM.fov;
    cam.position.set(0, y, z); viewer.controls.target.set(0, y - Math.sin(a) * far, z - Math.cos(a) * far); viewer.controls.update();
    const fit = () => {
      if (!cv.clientWidth) return;
      viewer.setSize(cv.clientWidth, cv.clientHeight);
      cam.aspect = PIC.w / PIC.h; cam.setViewOffset(PIC.w, PIC.h, PIECE.x * PIC.w, PIECE.y * PIC.h, PIECE.w * PIC.w, PIECE.h * PIC.h);
    };
    fit(); new ResizeObserver(fit).observe(cv);
    /* the gate behind them */
    const gate = new viewer.cameraLight.constructor(0xc45cff, 1500, 0, 2);
    gate.position.set(26, 14, -30); viewer.scene.add(gate);
    light(); new MutationObserver(light).observe(document.documentElement, {attributes: true, attributeFilter: ["class"]});
    viewer.playerWrapper.rotation.y = FRONT;
    if (!calm.matches) viewer.animation = new skinview3d.IdleAnimation();
  }
  function light() {
    const day = document.documentElement.classList.contains("light");
    viewer.globalLight.color.set(day ? 0xfff6ff : 0xe6d2ff); viewer.globalLight.intensity = day ? 3 : 2.3;
    viewer.cameraLight.color.set(0xf6e6ff); viewer.cameraLight.intensity = day ? .6 : .5;
  }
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

  /* ---------- pressing Play: the camera flies into the player's face, and the game is behind it ----------
     Nexus's own animation. js/game.js calls it when the game's page is added, and the game loads under it the whole time: Home
     only stays on top (.zoom in the CSS) until it has faded out. The player grows faster than the scene, so it looks like
     moving through it. Skipped with reduced motion, and when there's no 3D player to fly to. */
  const ZOOM = {time: 1150, scene: 2.3, player: 3.2, head: .583}; /* head: how far down the picture the face is */
  let zooming = false;
  N.zoomIn = () => {
    const view = $(".view-home"), hs = $("#hs"), bg = $(".home-bg");
    if (zooming || !viewer || calm.matches || document.hidden || !here() || !hs.classList.contains("ready") || !view.animate) return;
    zooming = true; drag = null; box.classList.remove("turn", "turning");
    const was = viewer.pixelRatio, wrap = viewer.playerWrapper.rotation, full = Math.PI * 2, from = wrap.y - Math.round(wrap.y / full) * full;
    viewer.pixelRatio = Math.min(3, devicePixelRatio * 2); /* sharp from close by */
    viewer.renderPaused = false;
    const dy = bg.clientHeight / 2 - (bg.clientHeight - hs.clientHeight * (1 - ZOOM.head));
    const y = ZOOM.head * 100, cy = (ZOOM.head - PIECE.y) / PIECE.h * 100, time = ZOOM.time, ease = "cubic-bezier(.62,0,.5,1)";
    hs.style.transformOrigin = `50% ${y}%`; cv.style.transformOrigin = `50% ${cy}%`;
    view.classList.add("zoom");
    const keep = {duration: time, easing: ease, fill: "forwards"}, gone = {duration: time * .28, easing: "ease-out", fill: "forwards"};
    const all = [
      hs.animate([{transform: "translateX(-50%)"}, {transform: `translateX(-50%) translateY(${dy}px) scale(${ZOOM.scene})`}], keep),
      cv.animate([{transform: "none"}, {transform: `scale(${ZOOM.player})`}], keep),
      box.animate([{opacity: 1}, {opacity: 0}], gone),
      $("#hsTag").animate([{opacity: 1}, {opacity: 0}], gone),
      view.animate([{opacity: 1}, {opacity: 1, offset: .74}, {opacity: 0}], {duration: time, fill: "forwards"})
    ];
    const t0 = performance.now(), turn = t => { if (!zooming) return; const p = Math.min(1, Math.max(0, (t - t0) / time / .6)); wrap.y = from * (1 - p * p * (3 - 2 * p)); if (p < 1) requestAnimationFrame(turn); };
    requestAnimationFrame(turn);
    /* a timer, because animations don't end while the tab is hidden */
    setTimeout(() => {
      zooming = false; view.classList.remove("zoom"); all.forEach(a => a.cancel());
      viewer.pixelRatio = was; wrap.y = FRONT; viewer.renderPaused = !here();
    }, time + 30);
  };

  /* .home-in lies over the scene, so it gets the pointer */
  let drag = null;
  const onPlayer = e => {
    if (!viewer || e.target.closest("button,a,.nf,.pc,.launch-wrap")) return false;
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    return x > .28 && x < .72 && y > .2 && y < .86;
  };
  box.addEventListener("pointermove", e => {
    if (drag) { viewer.playerWrapper.rotation.y += (e.clientX - drag.x) * .012; drag.far += Math.abs(e.clientX - drag.x); drag.x = e.clientX; }
    else box.classList.toggle("turn", onPlayer(e));
  });
  box.addEventListener("pointerdown", e => {
    if (e.button || !onPlayer(e)) return;
    drag = {x: e.clientX, far: 0}; box.classList.add("turning"); box.setPointerCapture(e.pointerId);
  });
  const end = open => () => { if (!drag) return; const still = drag.far < 5; drag = null; box.classList.remove("turning"); if (open && still) location.hash = "#locker"; };
  box.addEventListener("pointerup", end(true)); box.addEventListener("pointercancel", end(false));

  addEventListener("nexus:view", e => { if (e.detail === "home") start(); else if (viewer && !zooming) viewer.renderPaused = true; });
  addEventListener("nexus:profile", () => { if (viewer) dress(); });
  if (here()) start();
})();
