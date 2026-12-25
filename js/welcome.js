/* ============================================================
   EAGLERCRAFT NEXUS: the page before the launcher (welcome.html).
   Launching: a [data-launch="<view>"] link shows the loading screen, downloads the launcher's own files so it opens at
   once, then goes to LAUNCHER#<view>. data-open="signin" / "report" also opens that form there (openAsked in js/app.js).
   ============================================================ */
(function () {
  const LAUNCHER = "./";      /* the launcher's address; the links' href in welcome.html says the same */
  const MIN = 1500, MAX = 9000;  /* how long the loading screen stays up, at least and at most (ms) */
  const $ = s => document.querySelector(s);
  const get = k => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };

  /* ---------- loading screen ---------- */
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  let busy = false, run = 0;
  function progress(p, text) {
    $("#ldBar").style.setProperty("--p", Math.round(p * 20) * 5 + "%");
    $("#ldBar").setAttribute("aria-valuenow", Math.round(p * 100));
    if (text && $("#ldS").textContent !== text) $("#ldS").textContent = text;
  }
  /* the files index.html asks for (styles, scripts, pictures), read from the page itself so the list is never out of date */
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
    while (me === run) {
      const t = Math.min(1, (performance.now() - t0) / MIN), p = over ? t : Math.min(t, done / all);
      progress(p, p < .75 ? "Getting the launcher ready" : "Opening Nexus");
      if (over && t >= 1) break;
      await wait(60);
    }
    if (me !== run) return;
    await wait(200);
    $("#ld").classList.add("done");
    await wait(260);
    try { if (open) sessionStorage.setItem("nexus.open", open); } catch (e) {}
    location.href = LAUNCHER + "#" + view;
  }
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-launch]");
    if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;  /* new tab: a plain link */
    e.preventDefault(); launch(a.dataset.launch, a.dataset.open);
  });
  /* back from the launcher: the page can come back exactly as it was left, loading screen included */
  addEventListener("pageshow", e => { if (e.persisted) { run++; busy = false; $("#ld").hidden = true; document.body.classList.remove("loading"); } });

  /* signed in already (js/account.js): the player's name instead of "Sign in" */
  if (get("eagsync.uid") && get("eag.name")) { const b = $("#signIn"); b.textContent = get("eag.name"); b.dataset.launch = "locker"; delete b.dataset.open; b.href = LAUNCHER + "#locker"; }

  /* ---------- tabs ---------- */
  const tabs = [...document.querySelectorAll("[role=tab]")];
  function pick(t, focus) {
    tabs.forEach(x => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; $("#" + x.getAttribute("aria-controls")).hidden = !on; });
    if (focus) t.focus();
  }
  tabs.forEach((t, i) => {
    t.onclick = () => pick(t);
    t.onkeydown = e => { const d = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); } };
  });

  /* ---------- the three busiest servers, from the list the launcher uses ---------- */
  const RACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M7.5 7.5h.01M7.5 16.5h.01"/></svg>';
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  async function servers() {
    for (const u of ["https://eaglercraftlaunchers.github.io/featherlauncher/data/servers.json", "data/servers.json"]) {
      try {
        const r = await fetch(u); if (!r.ok) continue;
        const list = ((await r.json()).servers || []).filter(s => s.online !== false && s.name);
        if (list.length) return list.sort((a, b) => (+b.players || 0) - (+a.players || 0)).slice(0, 3);
      } catch (e) {}
    }
    return [];
  }
  servers().then(list => {
    if (!list.length) { $("#servers").hidden = true; return; }
    for (const s of list) {
      const a = el("a", "sv"), top = el("div", "sv-top"), ic = el("span", "sv-ic"), tx = el("div");
      a.href = LAUNCHER + "#servers"; a.dataset.launch = "servers";
      ic.innerHTML = RACK;
      if (/^https:\/\//.test(s.icon || "")) { const i = new Image(); i.alt = ""; i.referrerPolicy = "no-referrer"; i.onload = () => ic.replaceChildren(i); i.src = s.icon; }
      tx.append(el("b", "", s.name), el("small", "", (+s.players || 0).toLocaleString() + " online"));
      top.append(ic, tx); a.append(top, el("p", "", s.desc || "")); $("#svs").append(a);
    }
  });

  window.dispatchEvent(new CustomEvent("nexus:view", {detail: "welcome"}));
})();
