/* ============================================================
   EAGLERCRAFT NEXUS: the owner's admin page (admin.html, not in the menu).
   It only works for someone with a document admins/<uid> in Firestore, the same one FeatherLauncher's admin page uses.
   The database's rules (firestore.rules in the featherlauncher repo) decide what can be read, so anyone else
   who opens this page gets nothing, whatever this file does.

   Only what Nexus really keeps is shown, and today that's accounts:
   - users/<uid>: {app, feather, nexus, email} are marks both launchers write (js/account.js); its date is when the account was made
   - signups/<uid> = {app, via, t}: the launcher the account was made in, and how
   Accounts are shared with FeatherLauncher. The ones never used on Nexus are left out here, they're on Feather's page.
   Chat reports, problem reports, chat bans, plays and the audit log hold only Feather's data, so those sections say so.
   ============================================================ */
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const num = n => Number(n || 0).toLocaleString();
  const DAY = 864e5, DOCS = "projects/featherlauncher-30f99/databases/(default)/documents";
  const FEATHER_ADMIN = "https://featherlauncher.pages.dev/admin.html";
  const when = t => t ? new Date(t).toLocaleString([], {month: "short", day: "numeric", hour: "numeric", minute: "2-digit"}) : "";
  const acct = () => window.NX_ACCOUNT;

  /* ---------- Firestore ---------- */
  async function call(path, body) {
    const r = await fetch("https://firestore.googleapis.com/v1/" + path, {method: body ? "POST" : "GET", signal: AbortSignal.timeout(15000),
      headers: {"Authorization": "Bearer " + await acct().token(), "Content-Type": "application/json"}, body: body && JSON.stringify(body)});
    if (r.status === 404) return null;
    if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), {denied: r.status === 403});
    return r.json();
  }
  const val = f => !f ? undefined : "timestampValue" in f ? Date.parse(f.timestampValue) : "integerValue" in f ? +f.integerValue : f.stringValue;
  /* every document of a collection, 1,000 at a time; with fields, only those are downloaded */
  async function listAll(col, fields) {
    const out = []; let last = "";
    for (;;) {
      const res = await call(DOCS + ":runQuery", {structuredQuery: {from: [{collectionId: col}],
        select: fields ? {fields: fields.map(fieldPath => ({fieldPath}))} : undefined,
        orderBy: [{field: {fieldPath: "__name__"}, direction: "ASCENDING"}],
        startAt: last ? {values: [{referenceValue: last}], before: false} : undefined, limit: 1000}});
      const docs = (res || []).filter(r => r.document).map(r => r.document);
      for (const d of docs) { const o = {id: d.name.split("/").pop(), made: Date.parse(d.createTime)}; for (const k in d.fields || {}) o[k] = val(d.fields[k]); out.push(o); }
      if (docs.length < 1000) return out;
      last = docs[docs.length - 1].name;
    }
  }

  /* ---------- accounts ----------
     Which launcher an account was made in is worked out exactly as on Feather's admin.html, so the two pages agree.
     Change it in both places. The reasons for these dates and IDs are explained there. */
  const NEXUS_START = Date.parse("2026-12-21T16:19:07Z"), FEATHER_MARKS = Date.parse("2026-12-23T07:00:00Z");
  const EMAIL_BEFORE_LABELS = ["FD85756b", "2hG4"];
  async function loadAccounts() {
    const [users, signups] = await Promise.all([listAll("users", ["app", "feather", "nexus", "email"]), listAll("signups")]);
    const all = new Map();
    for (const u of users) {
      const t = u.made, mailed = t >= NEXUS_START && EMAIL_BEFORE_LABELS.some(p => u.id.startsWith(p));
      const app = t < NEXUS_START ? "feather" : mailed ? "nexus" : u.app === "nexus" || u.app === "feather" ? u.app
        : t >= FEATHER_MARKS ? (u.feather && u.feather < t + 5 * 6e4 ? "feather" : "nexus") : "unsure";
      all.set(u.id, {id: u.id, app, via: mailed ? "email" : "", t, email: u.email || "", feather: !!u.feather, nexus: u.nexus || 0});
    }
    for (const s of signups) all.set(s.id, Object.assign({id: s.id, email: "", feather: false, nexus: 0}, all.get(s.id), {app: s.app, via: s.via, t: s.t}));
    /* joined: when it was first used on Nexus. For one made in Feather that's its Nexus mark. */
    return [...all.values()].map(a => Object.assign(a, {
      onNexus: a.app === "nexus" || !!a.nexus, onFeather: a.app === "feather" || a.feather,
      joined: a.app === "nexus" ? a.t : a.nexus || a.t
    })).filter(a => a.onNexus || a.app === "unsure").sort((a, b) => b.joined - a.joined);
  }

  /* ---------- pages ---------- */
  let accounts = null, filter = "nexus", query = "", tab = "";
  const FILTERS = {
    nexus: ["All on Nexus", a => a.onNexus],
    made: ["Made in Nexus", a => a.app === "nexus"],
    both: ["Also on Feather", a => a.onNexus && a.onFeather],
    unsure: ["Not sure", a => !a.onNexus]
  };
  const pick = k => accounts.filter(FILTERS[k][1]);
  const VIA = {google: "Google", email: "email"}, APP = {nexus: "Nexus", feather: "Feather"};
  const title = t => `<h1 class="title">${t}</h1>`;
  const tile = (label, n, sub) => `<div class="ad-card ad-tile"><small>${label}</small><b>${num(n)}</b><em>${sub}</em></div>`;
  const row = a => `<li><span class="who">${a.email ? esc(a.email) : "No email saved yet"}<small>${esc(a.id)}</small></span>
    <span>${a.onNexus ? `<span class="ad-tag nexus">Nexus</span>` : `<span class="ad-tag">Not sure</span>`}${a.onFeather ? `<span class="ad-tag feather">Feather</span>` : ""}
    ${APP[a.app] || a.via ? `<small>Made${APP[a.app] ? " in " + APP[a.app] : ""}${VIA[a.via] ? " with " + VIA[a.via] : ""}</small>` : ""}</span><time>${esc(when(a.joined))}</time></li>`;
  const rows = list => `<ul class="ad-rows">${list.map(row).join("")}</ul>`;

  function overview() {
    const on = pick("nexus"), made = pick("made"), both = pick("both"), unsure = pick("unsure"), wk = Date.now() - 7 * DAY;
    /* new accounts per day, by this computer's calendar days */
    const days = Array.from({length: 14}, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i); return d; });
    const key = t => new Date(t).toDateString(), per = days.map(d => on.filter(a => key(a.joined) === d.toDateString()).length), top = Math.max(1, ...per);
    const day = d => d.toLocaleDateString([], {month: "short", day: "numeric"});
    const ways = [["Google", on.filter(a => a.via === "google").length], ["Email", on.filter(a => a.via === "email").length], ["Not saved", on.filter(a => !VIA[a.via]).length]].filter(w => w[1]);
    const most = Math.max(1, ...ways.map(w => w[1]));
    return title("OVERVIEW") + `<div class="ad-tiles">${tile("Nexus accounts", on.length, num(on.filter(a => a.joined >= wk).length) + " new in the last 7 days")}
      ${tile("Made in Nexus", made.length, "Signed up here first")}${tile("Also on Feather", both.length, "Same account on both")}
      ${unsure.length ? tile("Not sure", unsure.length, "Not in the Nexus count") : ""}</div>
      <div class="ad-two"><section class="ad-card"><div class="ad-h"><h2>New on Nexus per day</h2></div>
        <div class="ad-bars" role="img" aria-label="${esc(days.map((d, i) => day(d) + ": " + per[i]).join(", "))}">${per.map((n, i) => `<span title="${esc(day(days[i]))}: ${n}">${n || ""}<i style="height:${(n / top * 85).toFixed(1)}%"></i></span>`).join("")}</div>
        <div class="ad-bx"><span>${esc(day(days[0]))}</span><span>Today</span></div></section>
      <section class="ad-card"><div class="ad-h"><h2>How they signed up</h2></div>
        ${ways.map(w => `<div class="ad-hb"><span>${w[0]}</span><i style="width:${(w[1] / most * 100).toFixed(1)}%"></i><b>${num(w[1])}</b></div>`).join("") || `<p class="ad-note" style="margin:0">No accounts yet.</p>`}</section></div>
      <section class="ad-card"><div class="ad-h"><h2>Newest on Nexus</h2><button type="button" class="btn" data-go="accounts">See all accounts</button></div>
        ${on.length ? rows(on.slice(0, 5)) : `<p class="ad-note" style="margin:0">No accounts yet.</p>`}</section>
      <p class="ad-note">Nexus only saves accounts so far. Reports, bans, plays and the audit log are saved by Feather Launcher, on <a href="${FEATHER_ADMIN}" target="_blank" rel="noopener" style="text-decoration:underline">its admin page</a>.</p>`;
  }

  function accountsPage() {
    return title("ACCOUNTS") + `<section class="ad-card"><div class="ad-tools"><label class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><input id="adQ" type="search" placeholder="Find an email or account ID…" aria-label="Find an email or account ID" value="${esc(query)}" spellcheck="false" autocomplete="off"></label>
      <div class="ad-chips">${Object.keys(FILTERS).map(k => k === "unsure" && !pick(k).length ? "" : `<button type="button" data-filter="${k}" aria-pressed="${k === filter}">${FILTERS[k][0]} ${num(pick(k).length)}</button>`).join("")}</div></div>
      <div id="adList"></div></section>
      <p class="ad-note">The date is when the account was first used on Nexus. An email shows up the next time that person opens a launcher signed in.
      Accounts only used on Feather aren't listed here.${pick("unsure").length ? ` "Not sure" accounts were made between December 21 and 23, 2026, before every account was labelled, so they could be from either launcher.` : ""}</p>`;
  }
  function paintList() {
    const q = query.trim().toLowerCase(), list = pick(filter).filter(a => !q || a.email.toLowerCase().includes(q) || a.id.toLowerCase().includes(q));
    $("#adList").innerHTML = list.length ? rows(list.slice(0, 100)) + (list.length > 100 ? `<p class="ad-note">Showing the newest 100 of ${num(list.length)}. Search to find the others.</p>` : "")
      : `<p class="ad-note">${q ? "No account matches that." : "No accounts here yet."}</p>`;
  }

  /* sections with nothing from Nexus behind them */
  const none = (name, head, text, hash) => () => title(name) + `<div class="empty"><b>${head}</b><span>${text}</span><a class="btn" href="${FEATHER_ADMIN}#${hash}" target="_blank" rel="noopener">Open Feather's admin page</a></div>`;
  const PAGES = {
    overview, accounts: accountsPage,
    chat: none("CHAT REPORTS", "No chat on Nexus yet", "Players can't send messages in Nexus, so there's nothing to report. Reports from Feather's chat are on Feather's admin page.", "chat"),
    problems: none("PROBLEM REPORTS", "Nexus doesn't collect these yet", "Nexus has no way for players to report a problem. Reports sent from Feather are on Feather's admin page.", "problems"),
    bans: none("CHAT BANS", "No chat on Nexus yet", "There's no Nexus chat to ban anyone from. Bans from Feather's chat are on Feather's admin page.", "bans"),
    plays: none("PLAYS", "Nexus doesn't count plays yet", "Feather's play counts are on Feather's admin page. They don't include games launched from Nexus.", "plays"),
    audit: none("AUDIT LOG", "Nothing to log yet", "This page only shows information, so there are no admin actions to record. Bans and deletes made on Feather's admin page are logged there.", "audit")
  };
  function show(t) {
    tab = PAGES[t] ? t : "overview";
    document.querySelectorAll("#adNav [data-tab]").forEach(b => { const on = b.dataset.tab === tab; b.setAttribute("aria-current", on); if (on) b.scrollIntoView({block: "nearest", inline: "nearest"}); });
    $("#adMain").innerHTML = `<div class="ad-in">${PAGES[tab]()}</div>`; $("#adMain").scrollTop = 0;
    if (tab === "accounts") paintList();
  }

  /* ---------- who may come in ---------- */
  let shownFor = null, run = 0;
  function gate(head, text, button) {
    accounts = null; $("#adNav").hidden = true;
    $("#adMain").innerHTML = `<div class="ad-gate"><div class="empty" role="status"><b>${head}</b><span>${text}</span>${button || ""}<a class="btn" href="./">Back to Nexus</a></div></div>`;
  }
  const SIGN_IN = t => `<button type="button" class="btn btn-acc" id="adIn">${t}</button>`, RETRY = `<button type="button" class="btn btn-acc" id="adRetry">Try again</button>`;
  async function start() {
    const a = acct(), me = ++run;
    if (!a || !a.ready) return;
    if (a.error) return gate("Accounts couldn't load", "If you use an ad blocker, turn it off for this site and reload.", RETRY);
    if (!a.user) { shownFor = null; return gate("Sign in", "This page is only for the launcher's owner. Use the same Google account as on Feather's admin page.", SIGN_IN("Continue with Google")); }
    if (shownFor === a.user.uid) return;
    try {
      const ok = await call(`${DOCS}/admins/${a.user.uid}`);
      if (me !== run) return;
      if (!ok) return gate("This page is only for the launcher's owner", `You're signed in as ${esc(a.user.email || a.user.name || "another account")}. If you're the owner, use the same Google account as on Feather's admin page.`, SIGN_IN("Use another Google account"));
      const list = await loadAccounts();
      if (me !== run) return;
      accounts = list; shownFor = a.user.uid; $("#adNav").hidden = false; show(location.hash.slice(1));
    } catch (e) {
      console.warn("[admin]", e);
      if (me !== run) return;
      if (e.denied) gate("Firebase blocked this page", "Publish the newest firestore.rules from the featherlauncher repository (Firestore Database &gt; Rules), then try again.", RETRY);
      else gate("Couldn't load", "Check your internet and try again.", RETRY);
    }
  }

  document.addEventListener("click", async e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.tab || b.dataset.go) location.hash = b.dataset.tab || b.dataset.go;
    else if (b.dataset.filter) {
      filter = b.dataset.filter;
      document.querySelectorAll("[data-filter]").forEach(x => x.setAttribute("aria-pressed", x === b));
      paintList();
    } else if (b.id === "adRetry") location.reload();
    else if (b.id === "adIn") {
      b.disabled = true;
      try { await acct().google(); }
      catch (err) { const s = $(".ad-gate span"); if (s) s.textContent = err.nice ? err.message : "That didn't work. Try again."; b.disabled = false; }
    }
  });
  document.addEventListener("input", e => { if (e.target.id === "adQ") { query = e.target.value; paintList(); } });
  addEventListener("hashchange", () => { if (accounts) show(location.hash.slice(1)); });
  addEventListener("nexus:account", start);
  start();
})();
