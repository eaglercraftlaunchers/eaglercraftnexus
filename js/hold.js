/* A button that has to be held down, for things that can't be undone. The fill moves right with a wavy edge while it's
   held, runs back when it's let go early, and onHold runs once it's full.
     NHold(button, {label, done, name, ask, holdTime, releaseTime, resetAfter, wave, onHold, onDone})
   Works with a mouse, touch, and Space or Enter. Screen readers can only click, so a bare click asks with `ask` instead.
   onHold may be async: the done label shows when it finishes, and onDone runs resetAfter later. If it fails, the button resets.
   Looks are in css/nexus.css (.hold). */
window.NHold = function (el, o) {
  o = Object.assign({label: "Hold", done: "Done", holdTime: 2000, releaseTime: 200, resetAfter: 1200, wave: 6}, o);
  const calm = matchMedia("(prefers-reduced-motion:reduce)");
  el.type = "button"; el.classList.add("hold");
  el.innerHTML = `<svg class="hold-f" aria-hidden="true"><path/></svg><span class="hold-l"></span><span class="hold-d" aria-hidden="true"></span>`;
  const path = el.querySelector("path");
  el.querySelector(".hold-l").textContent = o.label; el.querySelector(".hold-d").textContent = o.done;
  let p = 0, held = false, busy = false, raf = 0, last = 0;

  const name = () => el.setAttribute("aria-label", o.name || o.label);
  function draw(t) {
    const w = el.clientWidth, h = el.clientHeight, a = calm.matches ? 0 : o.wave;
    const x = p * (w + 2 * a) - a;   /* starts and ends with the whole wave outside the button */
    let d = "M0 0";
    for (let i = 0; i <= 12; i++) d += `L${(p ? x + a * Math.sin(i / 12 * Math.PI * 2 + t / 160) : 0).toFixed(1)} ${(h * i / 12).toFixed(1)}`;
    path.setAttribute("d", d + `L0 ${h}Z`);
    el.style.setProperty("--p", p.toFixed(3));
  }
  function frame(t) {
    raf = 0;
    if (!el.isConnected) { held = false; return; }
    const dt = Math.min(100, Math.max(0, t - last)); last = t;   /* a frozen page doesn't count as holding */
    p = Math.min(1, Math.max(0, p + (held ? dt / o.holdTime : -dt / o.releaseTime)));
    draw(t);
    if (p === 1) return finish();
    if (held || p > 0) raf = requestAnimationFrame(frame);
  }
  const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const start = () => { if (busy || held) return; held = true; el.classList.add("on"); run(); };
  const stop = () => { if (!held) return; held = false; el.classList.remove("on"); if (!busy) run(); };
  const reset = () => { busy = false; el.classList.remove("done"); name(); run(); };
  async function finish() {
    busy = true; held = false; el.classList.remove("on"); p = 1; draw(0);
    try { await o.onHold(); } catch (e) { reset(); if (o.onError) o.onError(e); return; }
    el.classList.add("done"); el.setAttribute("aria-label", o.done);
    setTimeout(() => { if (!el.isConnected) return; reset(); if (o.onDone) o.onDone(); }, o.resetAfter);
  }

  el.addEventListener("pointerdown", e => { if (e.button || !e.isPrimary) return; try { el.setPointerCapture(e.pointerId); } catch (x) {} start(); });
  el.addEventListener("pointermove", e => {   /* sliding off the button lets go */
    if (!held || !el.hasPointerCapture(e.pointerId)) return;
    const r = el.getBoundingClientRect(), m = 8;
    if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) stop();
  });
  ["pointerup", "pointercancel", "lostpointercapture", "blur"].forEach(n => el.addEventListener(n, stop));
  el.addEventListener("contextmenu", e => e.preventDefault());   /* a long press on a phone */
  const key = e => e.key === " " || e.key === "Enter";
  el.addEventListener("keydown", e => { if (key(e)) { e.preventDefault(); if (!e.repeat) start(); } });
  el.addEventListener("keyup", e => { if (key(e)) { e.preventDefault(); stop(); } });
  el.addEventListener("click", e => { if (e.detail === 0 && !busy && !held && o.ask && confirm(o.ask)) finish(); });
  name(); draw(0);
};
