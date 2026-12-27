/* ============================================================
   EAGLERCRAFT NEXUS: the page before the launcher (index.html).
   This page is on GitHub Pages and the launcher on Cloudflare Pages (LAUNCHER). Browsers keep the two addresses' saved data
   apart, so this page can't tell whether someone is signed in or has the app installed: the launcher handles both.
   Launching: a [data-launch="<view>"] link shows the loading screen, then goes to LAUNCHER?from=welcome#<view>.
   data-open="signin" / "report" / "install" also opens that there (openAsked in js/app.js).
   ============================================================ */
(function () {
  const LAUNCHER = "https://eaglercraftnexus.pages.dev/";     /* the links' href in index.html says the same */
  const SHOWN = 1500;  /* how long the loading screen stays up (ms) */
  const $ = s => document.querySelector(s);

  /* ---------- loading screen ---------- */
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  let busy = false, run = 0;
  function progress(p, text) {
    $("#ldBar").style.setProperty("--p", p.toFixed(4));
    $("#ldBar").setAttribute("aria-valuenow", Math.round(p * 100));
    if (text && $("#ldS").textContent !== text) $("#ldS").textContent = text;
  }
  async function launch(view, open) {
    if (busy) return;
    busy = true;
    const me = ++run, t0 = performance.now();
    $("#ld").classList.remove("done"); $("#ld").hidden = false; document.body.classList.add("loading");
    while (me === run) {
      const p = Math.min(1, (performance.now() - t0) / SHOWN);
      progress(p, p < .75 ? "Getting the launcher ready" : "Opening Nexus");
      if (p === 1) break;
      await Promise.race([new Promise(requestAnimationFrame), wait(100)]);  /* the wait: a tab in the background draws no frames */
    }
    if (me !== run) return;
    await wait(200);
    $("#ld").classList.add("done");
    await wait(360);
    location.href = LAUNCHER + "?from=welcome" + (open ? "&open=" + open : "") + "#" + view;
  }
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-launch]");
    if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;  /* new tab: a plain link */
    e.preventDefault(); launch(a.dataset.launch, a.dataset.open);
  });
  /* back from the launcher: the page can come back exactly as it was left, loading screen included */
  addEventListener("pageshow", e => { if (e.persisted) { run++; busy = false; $("#ld").hidden = true; document.body.classList.remove("loading"); } });

  /* ---------- tabs ---------- */
  const tabs = [...document.querySelectorAll("[role=tab]")];
  /* the line is 100px wide and stretched to the tab's width */
  function line(jump) {
    const t = tabs.find(x => x.getAttribute("aria-selected") === "true"), l = $("#tabLine");
    if (jump) l.style.transition = "none";
    l.style.transform = `translateX(${t.offsetLeft}px) scaleX(${t.offsetWidth / 100})`;
    if (jump) { l.offsetWidth; l.style.transition = ""; }
  }
  new ResizeObserver(() => line(true)).observe($(".tabs")); line(true);
  function pick(t, focus) {
    if (t.getAttribute("aria-selected") === "true") { if (focus) t.focus(); return; }
    tabs.forEach(x => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; const p = $("#" + x.getAttribute("aria-controls")); p.hidden = !on; p.classList.toggle("swap", on); });
    line();
    if (focus) t.focus();
  }
  tabs.forEach((t, i) => {
    t.onclick = () => pick(t);
    t.onkeydown = e => { const d = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); } };
  });

  /* ---------- motion ---------- */
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  /* parts further down fade in the first time they're scrolled to. What's on screen already is left alone. */
  if (!calm.matches && "IntersectionObserver" in window) {
    const seen = new IntersectionObserver(list => list.forEach(e => {
      if (!e.isIntersecting) return;
      seen.unobserve(e.target); e.target.classList.add("in");
      if (e.target.closest("#launcher")) document.querySelectorAll(".panel img").forEach(i => i.loading = "eager");  /* the other tabs' pictures, before they're opened */
    }), {rootMargin: "0px 0px -8% 0px"});
    document.querySelectorAll("#launcher>h2,.tabs,#p-locker .panel-tx,#p-locker .shot,.cave-in>:not(.tags),.tags li,#friends>:not(.facts),.facts li,.last>*").forEach(n => {
      if (n.getBoundingClientRect().top < innerHeight) return;
      n.classList.add("rv"); n.style.setProperty("--d", (n.matches(".tags li") ? [...n.parentNode.children].indexOf(n) * .06 : n.matches(".shot") ? .1 : 0) + "s");
      /* done: hand the element back to its own hover transitions */
      n.addEventListener("transitionend", e => { if (e.target === n && e.propertyName === "transform") n.classList.remove("rv", "in"); });
      seen.observe(n);
    });
    /* reached with the keyboard: show it at once */
    document.addEventListener("focusin", e => { const n = e.target.closest(".rv"); if (n) n.classList.add("in"); });
  }

  /* the mouse wheel and trackpad glide to where they were going instead of jumping there. Touch, the keyboard and the
     scrollbar keep the browser's own scrolling, and take over at once. */
  let to = 0, at = 0, id = 0, prev = 0;
  const stop = () => { cancelAnimationFrame(id); id = 0; };
  function glide(now) {
    at += (to - at) * (1 - Math.exp(-Math.min(50, now - prev) / 95)); prev = now;
    if (Math.abs(to - at) < .4) at = to;
    scrollTo({top: at, behavior: "instant"});
    id = at === to ? 0 : requestAnimationFrame(glide);
  }
  addEventListener("wheel", e => {
    if (calm.matches || e.ctrlKey || e.shiftKey || e.defaultPrevented || busy || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (!id) { to = at = scrollY; prev = performance.now(); }
    const max = document.documentElement.scrollHeight - innerHeight;
    to = Math.max(0, Math.min(max, to + e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight * .9 : 1)));
    if (!id) id = requestAnimationFrame(glide);
  }, {passive: false});
  ["pointerdown", "keydown", "touchstart"].forEach(t => addEventListener(t, stop, {passive: true}));

  window.dispatchEvent(new CustomEvent("nexus:view", {detail: "welcome"}));
})();
