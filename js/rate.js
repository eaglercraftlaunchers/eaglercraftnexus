/* ============================================================
   EAGLERCRAFT NEXUS: star ratings on the Versions page's cards.
   Everyone sees a version's average. Signed-in players can rate it from 1 to 5, once per account: picking another star
   changes their rating, and picking the same one takes it back.

   Saved in the Firebase project Nexus shares with FeatherLauncher (the rules are in its firestore.rules):
   - nexusratings/all = {stars: {<version id>: {n, sum}}}: how many ratings each version has, and their stars added up
   - nexusrated/<uid> = {stars: {<version id>: 1 to 5, 0 once taken back}, last}: one account's own, only it can read them
   Both are written in one go. The rules refuse a write where the totals didn't move by what this account's rating did.
   Until those rules are published, no stars are shown.

   NRate.draw(card, version) puts the stars on a card, or updates them. The look and movement follow the PeekRating
   React component: the star you point at peeks up out of the row with its label, and pops when picked.
   ============================================================ */
(function () {
  const DB = "projects/featherlauncher-30f99/databases/(default)/documents", API = "https://firestore.googleapis.com/v1/", KEY = "?key=AIzaSyADEYd26wKDZPGBy0tG_KyStpOYIokHWH8";
  const LABELS = ["Poor", "Fair", "Good", "Great", "Superb"];
  const CACHE = "nexus.ratings", FRESH = 120000;
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1-5.4-3-5.4 3 1.1-6.1L3.2 9.4l6.1-.8z"/></svg>';
  const user = () => window.NX_ACCOUNT && NX_ACCOUNT.user;
  const num = f => +(f && (f.integerValue || f.doubleValue)) || 0;
  const starsOf = d => d && d.fields && d.fields.stars && d.fields.stars.mapValue.fields || {};
  const cards = new Set(); /* every card's row of stars */

  let totals = null, got = 0, mine = {}, who = "", mineReady = Promise.resolve(), queue = Promise.resolve();
  try { totals = JSON.parse(localStorage.getItem(CACHE)); } catch (e) {}

  /* ---------- online ---------- */
  async function read(path, auth) {
    const r = await fetch(API + DB + "/" + path + KEY, auth ? {headers: {"Authorization": "Bearer " + await NX_ACCOUNT.token()}} : {});
    if (r.status === 404) return null; /* nobody has rated anything yet */
    if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), {status: r.status});
    return r.json();
  }
  async function loadTotals() {
    got = Date.now();
    try {
      const f = starsOf(await read("nexusratings/all"));
      totals = {};
      for (const id in f) { const x = f[id].mapValue.fields || {}; totals[id] = {n: num(x.n), sum: num(x.sum)}; }
      try { localStorage.setItem(CACHE, JSON.stringify(totals)); } catch (e) {}
    } catch (e) { console.warn("[ratings]", e); got = 0; if (e.status === 403) totals = null; }
  }
  async function loadMine() {
    const u = user(); if (!u) { mine = {}; return; }
    try {
      const f = starsOf(await read("nexusrated/" + u.uid, true)), now = {};
      for (const id in f) now[id] = num(f[id]);
      if (who === u.uid) mine = now;
    } catch (e) { console.warn("[ratings] yours", e); }
  }
  async function send(id, was, now) {
    const at = "stars.`" + id + "`", n = (now > 0) - (was > 0), add = (f, k) => ({fieldPath: at + "." + f, increment: {integerValue: String(k)}});
    const r = await fetch(API + DB + ":commit" + KEY, {method: "POST", headers: {"Authorization": "Bearer " + await NX_ACCOUNT.token(), "Content-Type": "application/json"}, body: JSON.stringify({writes: [
      {update: {name: `${DB}/nexusrated/${who}`, fields: {last: {stringValue: id}, stars: {mapValue: {fields: {[id]: {integerValue: String(now)}}}}}}, updateMask: {fieldPaths: ["last", at]}},
      {transform: {document: DB + "/nexusratings/all", fieldTransforms: [add("n", n), add("sum", now - was)]}}
    ]})});
    if (!r.ok) throw new Error("HTTP " + r.status);
  }

  /* what the page shows, changed straight away; the saving follows, one rating at a time */
  function apply(id, now) {
    const was = mine[id] || 0, t = totals[id] || {n: 0, sum: 0};
    mine[id] = now;
    totals[id] = {n: t.n + (now > 0) - (was > 0), sum: t.sum + now - was};
    paint();
    return was;
  }
  async function rate(id, star) {
    const uid = who;
    await mineReady;
    if (!totals || !user() || who !== uid) return;
    const now = mine[id] === star ? 0 : star, was = apply(id, now);
    queue = queue.then(async () => {
      if (who !== uid) return;
      try { await send(id, was, now); }
      catch (e) {
        /* most likely rated on another device since this page opened: look again, and save it over that */
        console.warn("[ratings] save", e);
        try {
          await Promise.all([loadTotals(), loadMine()]);
          if ((mine[id] || 0) !== now && totals) { const old = mine[id] || 0; await send(id, old, now); apply(id, now); }
        } catch (e2) { console.warn("[ratings] save", e2); N.toast("Couldn't save your rating. Check your internet and try again."); }
        paint();
      }
    });
  }

  /* ---------- the stars ---------- */
  const short = n => n < 1000 ? String(n) : (n / 1000).toFixed(n < 9950 ? 1 : 0) + "k";
  function paint() { cards.forEach(paintOne); }
  function paintOne(el) {
    el.hidden = !totals; if (!totals) return;
    const id = el._v.id, t = totals[id] || {n: 0, sum: 0}, avg = t.n > 0 ? t.sum / t.n : 0, me = mine[id] || 0, hot = el._hot;
    el.setAttribute("aria-label", `Rate ${el._v.name}. ${avg ? `${avg.toFixed(1)} out of 5 from ${t.n} rating${t.n === 1 ? "" : "s"}` : "No ratings yet"}`);
    el.querySelectorAll(".rt-s").forEach((s, i) => {
      s.style.setProperty("--f", hot ? +(i < hot) : Math.max(0, Math.min(1, avg - i)));
      s.classList.toggle("up", i + 1 === hot); s.classList.toggle("me", i + 1 === me);
      s.setAttribute("aria-pressed", i + 1 === me);
      s.tabIndex = i + 1 === (hot || me || 1) ? 0 : -1;
    });
    el.querySelector(".rt-n").innerHTML = avg ? `<b>${avg.toFixed(1)}</b><span> (${short(t.n)})</span>` : "";
    el.classList.toggle("hot", !!hot);
    if (!hot) return;
    const tip = el.querySelector(".rt-tip"), s = el.querySelectorAll(".rt-s")[hot - 1];
    tip.textContent = LABELS[hot - 1] + (hot === me ? " (yours, pick again to undo)" : "");
    /* under its star, but never past the card's right edge, which would cut it off */
    tip.style.left = Math.min(el.offsetWidth - tip.offsetWidth, s.offsetLeft + s.offsetWidth / 2 - tip.offsetWidth / 2) + "px";
  }
  function make() {
    const el = document.createElement("div");
    el.className = "rt"; el.setAttribute("role", "group");
    el.innerHTML = `<span class="rt-tip" aria-hidden="true"></span>${LABELS.map((l, i) => `<button type="button" class="rt-s" aria-label="${i + 1} star${i ? "s" : ""}, ${l}"><span class="rt-i">${STAR}${STAR}</span></button>`).join("")}<span class="rt-n"></span>`;
    const all = [...el.querySelectorAll(".rt-s")], hover = n => { clearTimeout(el._t); if (el._hot !== n) { el._hot = n; paintOne(el); } };
    all.forEach((s, i) => {
      s.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") hover(i + 1); });
      s.addEventListener("focus", () => { if (s.matches(":focus-visible")) hover(i + 1); });
      s.addEventListener("click", e => {
        if (!user()) { N.authModal("in"); N.toast("Sign in to rate " + el._v.name); hover(0); return; }
        s.classList.remove("rt-pop"); void s.offsetWidth; s.classList.add("rt-pop");
        hover(i + 1); rate(el._v.id, i + 1);
        if (e.pointerType === "touch") el._t = setTimeout(hover, 1400, 0); /* no pointer stays on a star there */
      });
      s.addEventListener("animationend", () => s.classList.remove("rt-pop"));
    });
    el.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") hover(0); });
    el.addEventListener("focusout", e => { if (!el.contains(e.relatedTarget)) hover(0); });
    el.addEventListener("keydown", e => {
      const i = all.indexOf(document.activeElement), to = {ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: 4}[e.key];
      if (i < 0 || to === undefined) return;
      e.preventDefault(); if (all[to]) { hover(to + 1); all[to].focus(); }
    });
    el.addEventListener("click", e => e.stopPropagation()); /* a click on a card selects it */
    return el;
  }
  function draw(card, v) {
    let el = card._rate;
    if (!el) { el = card._rate = make(); card.append(el); cards.add(el); }
    if (el._v !== v) { el._v = v; el._hot = 0; }
    paintOne(el);
    if (Date.now() - got > FRESH) loadTotals().then(paint);
  }

  addEventListener("nexus:account", () => {
    const id = user() ? user().uid : ""; if (id === who) return;
    who = id; mine = {}; mineReady = loadMine().then(paint);
  });
  window.NRate = {draw};
})();
