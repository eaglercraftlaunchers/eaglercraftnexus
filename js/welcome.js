/* ============================================================
   EAGLERCRAFT NEXUS: the page before the launcher (index.html).
   Launching: a [data-launch="<view>"] link shows the loading screen, downloads the launcher's own files so it opens at
   once, then goes to LAUNCHER#<view>. data-open="signin" / "account" / "report" also opens that there (openAsked in js/app.js).
   ============================================================ */
(function () {
  const LAUNCHER = "launcher.html";     /* the launcher's address; the links' href in index.html says the same */
  const MIN = 1500, MAX = 9000;  /* how long the loading screen stays up, at least and at most (ms) */
  const $ = s => document.querySelector(s);
  const get = k => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };

  /* ---------- loading screen ---------- */
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  let busy = false, run = 0;
  function progress(p, text) {
    $("#ldBar").style.setProperty("--p", p.toFixed(4));
    $("#ldBar").setAttribute("aria-valuenow", Math.round(p * 100));
    if (text && $("#ldS").textContent !== text) $("#ldS").textContent = text;
  }
  /* the files launcher.html asks for (styles, scripts, pictures), read from the page itself so the list is never out of date */
  async function launcherFiles() {
    const r = await fetch(LAUNCHER); if (!r.ok) throw new Error("HTTP " + r.status);
    const doc = new DOMParser().parseFromString(await r.text(), "text/html"), base = new URL(LAUNCHER, location.href);
    const urls = [...doc.querySelectorAll("link[rel=stylesheet],script[src],img[src]")].map(e => new URL(e.getAttribute("href") || e.getAttribute("src"), base).href);
    return [...new Set([...urls, new URL("images/home-cave.webp", base).href])].filter(u => u.startsWith(base.origin));
  }
  async function launch(view, open) {
    if (busy) return;
    busy = true;
    const me = ++run, t0 = performance.now();
    $("#ld").classList.remove("done"); $("#ld").hidden = false; document.body.classList.add("loading");
    let done = 0, all = 1;
    progress(0, "Getting the launcher ready");
    const files = launcherFiles().then(list => { all = list.length; return Promise.all(list.map(u => fetch(u).then(r => r.blob()).catch(() => {}).then(() => { done++; }))); });
    let over = false;
    Promise.race([files.catch(() => {}), wait(MAX)]).then(() => { over = true; });
    /* the bar follows the slower of the two: the files, or the shortest time the screen stays up */
    let shown = 0, last = t0;
    while (me === run) {
      const now = performance.now(), t = Math.min(1, (now - t0) / MIN), p = over ? t : Math.min(t, done / all);
      shown += (p - shown) * (1 - Math.exp(-(now - last) / 110)); last = now;  /* glides there, so it never jumps */
      if (over && t >= 1 && shown > .995) shown = 1;
      progress(shown, shown < .75 ? "Getting the launcher ready" : "Opening Nexus");
      if (shown === 1) break;
      await Promise.race([new Promise(requestAnimationFrame), wait(100)]);  /* the wait: a tab in the background draws no frames */
    }
    if (me !== run) return;
    await wait(200);
    $("#ld").classList.add("done");
    await wait(360);
    try { sessionStorage.setItem("nexus.fade", "1"); if (open) sessionStorage.setItem("nexus.open", open); } catch (e) {}
    location.href = LAUNCHER + "#" + view;
  }
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-launch]");
    if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;  /* new tab: a plain link */
    e.preventDefault(); launch(a.dataset.launch, a.dataset.open);
  });
  /* back from the launcher: the page can come back exactly as it was left, loading screen included */
  addEventListener("pageshow", e => { if (e.persisted) { run++; busy = false; $("#ld").hidden = true; document.body.classList.remove("loading"); } });

  /* signed in, the top right shows the face of the skin picked in the Locker ("eag.skin", js/skins.js), or Steve's */
  function paintFace() {
    let src = ""; try { src = JSON.parse(get("eag.skin")).png; } catch (e) {}
    const steve = "images/skins/steve.png", img = new Image();
    img.onload = () => {
      const g = $("#me canvas").getContext("2d");
      g.clearRect(0, 0, 8, 8); g.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8); g.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8);
    };
    img.onerror = () => { img.onerror = null; img.src = steve; };
    img.src = src || steve;
  }
  addEventListener("pageshow", paintFace);

  /* ---------- installing the app (manifest.webmanifest: its own window, opening on the launcher) ----------
     Chrome, Edge and other Chromium browsers hand over their install window ("beforeinstallprompt") when Nexus can be
     installed and isn't yet, so one press installs it. Everywhere else the button shows how to do it by hand.
     Already installed: Chrome and Edge 140+ can say so themselves (related_applications in the manifest: the app's id now,
     and the one it had before). For older ones, INST remembers it: set here, and by the app itself (js/app.js). */
  const INST = "nexus.installed";
  let ask = null, asked = [], sure = false;  /* sure: the browser itself said it's installed */
  const ua = navigator.userAgent, installBtns = document.querySelectorAll("[data-install]");
  const label = (text, off) => installBtns.forEach(b => { b.querySelector("span").textContent = text; b.disabled = !!off; });
  const setInst = on => { try { if (on) localStorage.setItem(INST, "1"); else localStorage.removeItem(INST); } catch (e) {} };
  const installed = () => label("Already installed", true);
  addEventListener("beforeinstallprompt", e => {  /* normally only sent while it isn't installed */
    e.preventDefault(); if (sure) return;
    ask = e; setInst(false); label("Install the app"); asked.splice(0).forEach(f => f());
  });
  addEventListener("appinstalled", () => { ask = null; setInst(true); installed(); });
  if (get(INST)) installed();
  if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(l => { if (l.length) { sure = true; ask = null; installed(); } }).catch(() => {});
  /* Chrome can turn this tab into the app's window once it's installed: go on to the launcher there */
  ["standalone", "window-controls-overlay"].forEach(m => matchMedia("(display-mode: " + m + ")").addEventListener("change", e => { if (e.matches) location.replace(LAUNCHER); }));

  /* computer browsers with no way to install a web app. Arc looks like Chrome but adds its own colours to the page; Opera says OPR. */
  const cant = () => !/Android|iPhone|iPad|iPod/.test(ua) && (/Firefox\/|OPR\/|Opera/.test(ua) || isArc());
  const isArc = () => !!getComputedStyle(document.documentElement).getPropertyValue("--arc-palette-title").trim();
  /* the browser's name for that message. Browsers built on Firefox can add their own name after it, so only plain Firefox is called Firefox. */
  const browser = () => /OPR\/|Opera/.test(ua) ? "Opera" : isArc() ? "Arc" : /Firefox\/[\d.]+$/.test(ua) && !/Seamonkey/i.test(ua) ? "Firefox" : "Your current browser";
  function howTo() {
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
    if (ios) return ["Add Nexus to your Home Screen, and it opens in its own window.", ["Tap the Share button in your browser.", "Choose Add to Home Screen.", "Tap Add."]];
    if (cant()) return [browser() + " doesn't support the isolated app. Open Nexus in Chrome or Edge to install it.", [], "Can't install here"];
    if (android) return ["Your browser can add Nexus from its menu.", ["Open the browser's menu.", "Choose Install app or Add to Home screen.", "Confirm."]];
    if (/Safari\//.test(ua) && !/Chrom(e|ium)\/|Edg\/|OPR\//.test(ua)) return ["Safari adds Nexus to your Dock. This needs macOS Sonoma or newer.", ["Open the File menu at the top of the screen.", "Choose Add to Dock.", "Click Add."]];
    return ["Your browser didn't offer to install Nexus. If you have it already, open it from your apps. If not:", ["Click the install icon at the right end of the address bar.", "Click Install.", "No icon there? Open this page in Chrome or Edge."]];
  }
  /* the browser's install window can take a moment to be ready after the page opens */
  const chromium = /Chrom(e|ium)\//.test(ua) && "onbeforeinstallprompt" in window;
  async function install() {
    if (!ask && chromium && !cant()) { label("Getting ready…", true); await Promise.race([new Promise(ok => asked.push(ok)), wait(2500)]); label("Install the app"); }
    if (ask) {
      const e = ask; ask = null;  /* each one can be used once; the browser sends another if it's turned down */
      try { await e.prompt(); await e.userChoice; return; } catch (err) { console.warn("[nexus] install", err); }
    }
    const [text, steps, title] = howTo();
    $("#instT").textContent = title || "Install Nexus";
    $("#instP").textContent = text; $("#instL").hidden = !steps.length;
    $("#instL").replaceChildren(...steps.map(s => { const li = document.createElement("li"); li.textContent = s; return li; }));
    $("#inst").showModal();
  }
  installBtns.forEach(b => b.onclick = install);
  $("#inst").onclick = e => { if (e.target === $("#inst")) { const r = $("#inst").getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $("#inst").close(); } };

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
    document.querySelectorAll("#launcher>h2,.tabs,#p-locker .panel-tx,#p-locker .shot,.cave-in>:not(.tags),.tags li,.last>*").forEach(n => {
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
    if (calm.matches || e.ctrlKey || e.shiftKey || e.defaultPrevented || busy || $("#inst").open || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (!id) { to = at = scrollY; prev = performance.now(); }
    const max = document.documentElement.scrollHeight - innerHeight;
    to = Math.max(0, Math.min(max, to + e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight * .9 : 1)));
    if (!id) id = requestAnimationFrame(glide);
  }, {passive: false});
  ["pointerdown", "keydown", "touchstart"].forEach(t => addEventListener(t, stop, {passive: true}));

  window.dispatchEvent(new CustomEvent("nexus:view", {detail: "welcome"}));
})();
