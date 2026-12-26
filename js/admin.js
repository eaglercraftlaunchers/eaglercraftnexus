/* ============================================================
   EAGLERCRAFT NEXUS: the owner's admin page (admin.html, not in the menu).
   It only works for someone with a document admins/<uid> in Firestore, the same one FeatherLauncher's admin page uses.
   The database's rules (firestore.rules in the featherlauncher repo) decide what can be read, so anyone else
   who opens this page gets nothing, whatever this file does.

   Only what Nexus really keeps is shown:
   - users/<uid>: {app, feather, nexus, email} are marks both launchers write (js/account.js); its date is when the account was made
   - signups/<uid> = {app, via, t}: the launcher the account was made in, and how
   Accounts are shared with FeatherLauncher. The ones never used on Nexus are left out here, they're on Feather's page.
   - nexusplays/<build> = {n, v, b} and nexusreports/<id>: play counts and problem reports (js/feedback.js)
   - audit/<id> = {by, byName, act, target, note, t, app: "nexus"}: deletes made here, written in the same commit as the
     delete, so the log can't miss one. The log is shared with Feather, whose own entries have no app.
   - nexuschatreports/<id>, nexusbans/<uid>: reports about Relay messages and who can't send any (js/friends.js).
     A reported chat can be read here (nexusflags/<chat id>); the others can't. Feather's chat has its own.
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
  const val = f => !f ? undefined : "timestampValue" in f ? Date.parse(f.timestampValue) : "integerValue" in f ? +f.integerValue
    : "arrayValue" in f ? (f.arrayValue.values || []).map(val) : "mapValue" in f ? Object.fromEntries(Object.entries(f.mapValue.fields || {}).map(([k, v]) => [k, val(v)])) : f.stringValue;
  const toRow = d => { const o = {id: d.name.split("/").pop(), made: Date.parse(d.createTime)}; for (const k in d.fields || {}) o[k] = val(d.fields[k]); return o; };
  const runQuery = async (q, parent) => ((await call((parent || DOCS) + ":runQuery", {structuredQuery: q})) || []).filter(r => r.document).map(r => toRow(r.document));
  /* every document of a collection, 1,000 at a time; with fields, only those are downloaded */
  async function listAll(col, fields) {
    const out = []; let last = "";
    for (;;) {
      const res = await call(DOCS + ":runQuery", {structuredQuery: {from: [{collectionId: col}],
        select: fields ? {fields: fields.map(fieldPath => ({fieldPath}))} : undefined,
        orderBy: [{field: {fieldPath: "__name__"}, direction: "ASCENDING"}],
        startAt: last ? {values: [{referenceValue: last}], before: false} : undefined, limit: 1000}});
      const docs = (res || []).filter(r => r.document).map(r => r.document);
      out.push(...docs.map(toRow));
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

  /* ---------- plays, problem reports and the audit log ----------
     null means the rules for them aren't published yet; the rest of the page still works */
  let plays = null, reports = null, audit = null, chats = null, bans = null;
  const optional = p => p.catch(e => { if (!e.denied) throw e; return null; });
  async function loadRest() {
    [plays, reports, audit, chats, bans] = await Promise.all([
      optional(runQuery({from: [{collectionId: "nexusplays"}], orderBy: [{field: {fieldPath: "n"}, direction: "DESCENDING"}], limit: 500})),
      optional(runQuery({from: [{collectionId: "nexusreports"}], orderBy: [{field: {fieldPath: "t"}, direction: "DESCENDING"}], limit: 200})),
      /* sorted here: filtering and sorting in Firestore would need an index made by hand */
      optional(runQuery({from: [{collectionId: "audit"}], where: {fieldFilter: {field: {fieldPath: "app"}, op: "EQUAL", value: {stringValue: "nexus"}}}}).then(l => l.sort((a, b) => b.t - a.t))),
      optional(runQuery({from: [{collectionId: "nexuschatreports"}], orderBy: [{field: {fieldPath: "t"}, direction: "DESCENDING"}], limit: 200})),
      optional(runQuery({from: [{collectionId: "nexusbans"}], limit: 500}).then(l => l.sort((a, b) => b.t - a.t)))
    ]);
    const n = reports ? reports.length : 0; $("#adProb").textContent = n >= 200 ? "200+" : n || "";
    $("#adChat").textContent = chats && chats.filter(r => r.status !== "done").length || "";
  }
  const verName = p => p.v === "launcher" ? "Nexus itself" : "Eaglercraft " + p.v + (p.b ? " " + p.b : "");
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), n => (n % 36).toString(36)).join("");
  /* a change and its log entry, in one commit */
  async function act(change, what, target, note) {
    const u = acct().user, str = (x, n) => ({stringValue: String(x || "").slice(0, n)});
    await call(DOCS + ":commit", {writes: [change,
      {update: {name: `${DOCS}/audit/${rid()}`, fields: {by: str(u.uid, 128), byName: str(u.name || u.email || "Admin", 40), act: str(what, 10),
        target: str(target, 80), note: str(note, 200), app: str("nexus", 10)}},
        updateTransforms: [{fieldPath: "t", setToServerValue: "REQUEST_TIME"}], currentDocument: {exists: false}}]});
  }
  const deleteReport = id => { const r = reports.find(x => x.id === id); return act({delete: `${DOCS}/nexusreports/${id}`}, "delete", "Nexus problem report: " + r.kind, verName(r)); };
  const chatRep = id => chats.find(r => r.id === id);
  const CHAT = {
    del: r => act({delete: `${DOCS}/nexuschatreports/${r.id}`}, "delete", "chat report on " + r.aboutName, r.reason),
    done: r => act({update: {name: `${DOCS}/nexuschatreports/${r.id}`, fields: {status: {stringValue: "done"}}}, updateMask: {fieldPaths: ["status"]}, currentDocument: {exists: true}}, "done", "report on " + r.aboutName, r.reason),
    ban: r => act({update: {name: `${DOCS}/nexusbans/${r.about}`, fields: {name: {stringValue: r.aboutName}, why: {stringValue: r.reason}}}, updateTransforms: [{fieldPath: "t", setToServerValue: "REQUEST_TIME"}]}, "ban", r.aboutName, r.reason),
    unban: b => act({delete: `${DOCS}/nexusbans/${b.id}`}, "unban", b.name, b.why)
  };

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

  const RULES = `<p class="ad-note" style="margin:0">Firebase isn't set up for this yet. Publish the newest <b>firestore.rules</b> from the featherlauncher repository (Firestore Database &gt; Rules), then reload.</p>`;
  const hbars = list => { const top = Math.max(1, ...list.map(x => x[1])); return list.map(x => `<div class="ad-hb"><span>${esc(x[0])}</span><i style="width:${(x[1] / top * 100).toFixed(1)}%"></i><b>${num(x[1])}</b></div>`).join(""); };
  const playBars = n => !plays ? RULES : plays.length ? `<div class="ad-wide">${hbars(plays.slice(0, n).map(p => [verName(p), p.n]))}</div>` : `<p class="ad-note" style="margin:0">No plays counted yet.</p>`;
  const totalPlays = () => plays.reduce((a, p) => a + p.n, 0);
  const auditRows = list => `<ul class="ad-rows">${list.map(a => `<li><span class="who"><b>${esc(a.byName || "Admin")}</b> ${{delete: "deleted", ban: "banned from chat:", unban: "unbanned from chat:", done: "marked done:"}[a.act] || esc(a.act)} ${esc(String(a.target || "").replace(/^Nexus problem report: /, "a problem report: "))}</span><span>${esc(a.note)}</span><time>${esc(when(a.t))}</time></li>`).join("")}</ul>`;

  function overview() {
    const on = pick("nexus"), made = pick("made"), both = pick("both"), unsure = pick("unsure"), wk = Date.now() - 7 * DAY;
    /* new accounts per day, by this computer's calendar days */
    const days = Array.from({length: 14}, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i); return d; });
    const key = t => new Date(t).toDateString(), per = days.map(d => on.filter(a => key(a.joined) === d.toDateString()).length), top = Math.max(1, ...per);
    const day = d => d.toLocaleDateString([], {month: "short", day: "numeric"});
    const ways = [["Google", on.filter(a => a.via === "google").length], ["Email", on.filter(a => a.via === "email").length], ["Not saved", on.filter(a => !VIA[a.via]).length]].filter(w => w[1]);
    return title("OVERVIEW") + `<div class="ad-tiles">${tile("Nexus accounts", on.length, num(on.filter(a => a.joined >= wk).length) + " new in the last 7 days")}
      ${tile("Made in Nexus", made.length, "Signed up here first")}${tile("Also on Feather", both.length, "Same account on both")}
      ${unsure.length ? tile("Not sure", unsure.length, "Not in the Nexus count") : ""}
      ${plays ? tile("Plays", totalPlays(), "Games launched") : ""}${reports ? tile("Problem reports", reports.length, num(reports.filter(r => r.t >= wk).length) + " in the last 7 days") : ""}</div>
      <div class="ad-two"><section class="ad-card"><div class="ad-h"><h2>New on Nexus per day</h2></div>
        <div class="ad-bars" role="img" aria-label="${esc(days.map((d, i) => day(d) + ": " + per[i]).join(", "))}">${per.map((n, i) => `<span title="${esc(day(days[i]))}: ${n}">${n || ""}<i style="height:${(n / top * 85).toFixed(1)}%"></i></span>`).join("")}</div>
        <div class="ad-bx"><span>${esc(day(days[0]))}</span><span>Today</span></div></section>
      <section class="ad-card"><div class="ad-h"><h2>How they signed up</h2></div>
        ${hbars(ways) || `<p class="ad-note" style="margin:0">No accounts yet.</p>`}</section></div>
      <div class="ad-two"><section class="ad-card"><div class="ad-h"><h2>Most played</h2><button type="button" class="btn" data-go="plays">See all plays</button></div>${playBars(6)}</section>
      <section class="ad-card"><div class="ad-h"><h2>Newest problem reports</h2><button type="button" class="btn" data-go="problems">Read reports</button></div>
        ${!reports ? RULES : reports.length ? `<ul class="ad-rows ad-short">${reports.slice(0, 4).map(r => `<li><span class="who">${esc(r.kind)}<small>${esc(verName(r))}</small></span><time>${esc(when(r.t))}</time></li>`).join("")}</ul>` : `<p class="ad-note" style="margin:0">No problem reports.</p>`}</section></div>
      <section class="ad-card"><div class="ad-h"><h2>Newest on Nexus</h2><button type="button" class="btn" data-go="accounts">See all accounts</button></div>
        ${on.length ? rows(on.slice(0, 5)) : `<p class="ad-note" style="margin:0">No accounts yet.</p>`}</section>`;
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

  const problemsPage = () => title("PROBLEM REPORTS") + `<section class="ad-card">${!reports ? RULES : reports.length ? `<ul class="ad-reps">${reports.map(r => `<li>
      <h2>${esc(r.kind)}</h2><small>${esc(verName(r))} · ${esc(when(r.t))}</small><p>${esc(r.text)}</p>${r.info ? `<small class="info">${esc(r.info)}</small>` : ""}
      <button type="button" class="btn btn-red" data-del="${esc(r.id)}">Delete</button></li>`).join("")}</ul>` : `<p class="ad-note" style="margin:0">No problem reports. The ones players send from Nexus show up here.</p>`}</section>`;
  const playsPage = () => title("PLAYS") + `<section class="ad-card">${plays && plays.length ? `<div class="ad-h"><h2>${num(totalPlays())} plays</h2></div>` : ""}${playBars(500)}</section>
      <p class="ad-note">Each version counts once per browser tab, starting when this was added to Nexus. Only games launched from Nexus are here. Feather counts its own.</p>`;
  const auditPage = () => title("AUDIT LOG") + `<section class="ad-card">${!audit ? RULES : audit.length ? auditRows(audit) : `<p class="ad-note" style="margin:0">No admin actions yet. Problem reports you delete here are logged.</p>`}</section>`;

  const msgsHtml = (list, head) => `<small>${esc(head)}</small>${list.length ? list.map(m => `<p class="ad-msg${m.them ? " them" : ""}"><b>${esc(m.name)}</b> ${esc(m.text)} <time>${esc(when(m.t))}</time></p>`).join("") : `<p class="ad-msg">No messages.</p>`}`;
  const banned = uid => !!bans && bans.some(b => b.id === uid);
  function chatPage() {
    const list = (chats || []).filter(r => r.status !== "done").concat((chats || []).filter(r => r.status === "done"));
    return title("CHAT REPORTS") + `<section class="ad-card">${!chats ? RULES : list.length ? `<ul class="ad-reps">${list.map(r => `<li>
      <h2><span class="ad-tag${r.status === "done" ? "" : " nexus"}">${r.status === "done" ? "Done" : "Open"}</span>${esc(r.aboutName)}: ${esc(r.reason)}</h2>
      <small>Reported by ${esc(r.byName)} · ${esc(when(r.t))}${banned(r.about) ? " · banned from chat" : ""}</small>${r.note ? `<p>${esc(r.note)}</p>` : ""}
      <div class="ad-msgs">${msgsHtml((r.msgs || []).map(m => ({them: m.by === "reported", name: m.by === "reported" ? r.aboutName : r.byName, text: m.text, t: m.t})), "Messages sent with the report. Check the real chat before you ban anyone:")}</div>
      <div class="ad-acts"><button type="button" class="btn" data-real="${esc(r.id)}">Check the real chat</button>
      ${banned(r.about) ? `<button type="button" class="btn" data-unban="${esc(r.about)}">Unban</button>` : `<button type="button" class="btn btn-red" data-ban="${esc(r.id)}">Ban from chat</button>`}
      ${r.status === "done" ? "" : `<button type="button" class="btn" data-done="${esc(r.id)}">Mark done</button>`}
      <button type="button" class="btn" data-delchat="${esc(r.id)}">Delete</button></div></li>`).join("")}</ul>` : `<p class="ad-note" style="margin:0">No chat reports. When a player reports messages in Relay, they show up here.</p>`}</section>
      <p class="ad-note">Only Nexus's chat is here. Reports from Feather's chat are on <a href="${FEATHER_ADMIN}#chat" target="_blank" rel="noopener">Feather's admin page</a>.</p>`;
  }
  const bansPage = () => title("CHAT BANS") + `<section class="ad-card">${!bans ? RULES : bans.length ? `<ul class="ad-reps">${bans.map(b => `<li><h2>${esc(b.name)}</h2>
      <small>${esc(b.why)} · ${esc(when(b.t))} · ${esc(b.id)}</small><div class="ad-acts"><button type="button" class="btn" data-unban="${esc(b.id)}">Unban</button></div></li>`).join("")}</ul>` : `<p class="ad-note" style="margin:0">Nobody is banned from Nexus's chat.</p>`}</section>
      <p class="ad-note">Banned players can still play and read their chats, but can't send messages in Nexus. Feather has its own bans.</p>`;
  const PAGES = {
    overview, accounts: accountsPage,
    chat: chatPage,
    problems: problemsPage,
    bans: bansPage,
    plays: playsPage,
    audit: auditPage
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
    $("#adMain").innerHTML = `<div class="ad-gate"><div class="empty" role="status"><b>${head}</b><span>${text}</span>${button || ""}<a class="btn" href="launcher.html">Back to Nexus</a></div></div>`;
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
      const [list] = await Promise.all([loadAccounts(), loadRest()]);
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
    } else if (b.dataset.del) {
      if (!confirm("Delete this report for good?")) return;
      b.disabled = true;
      try { await deleteReport(b.dataset.del); await loadRest(); show(tab); }
      catch (err) { console.warn("[admin]", err); b.disabled = false; b.textContent = "Couldn't delete. Try again"; }
    } else if (b.dataset.real) {
      const r = chatRep(b.dataset.real); b.disabled = true;
      try {
        const list = await runQuery({from: [{collectionId: "msgs"}], orderBy: [{field: {fieldPath: "t"}, direction: "DESCENDING"}], limit: 200}, `${DOCS}/nexuschats/${r.cid}`);
        b.closest("li").querySelector(".ad-msgs").innerHTML = msgsHtml(list.reverse().map(m => ({them: m.by === r.about, name: m.by === r.about ? r.aboutName : r.byName, text: m.text, t: m.t})), "The real chat, newest 200 messages:");
        b.remove();
      } catch (err) { console.warn("[admin]", err); b.disabled = false; b.textContent = "Couldn't load. Try again"; }
    } else if (b.dataset.ban || b.dataset.unban || b.dataset.done || b.dataset.delchat) {
      const d = b.dataset, r = d.unban ? bans.find(x => x.id === d.unban) : chatRep(d.ban || d.done || d.delchat);
      if (d.ban && !confirm(`Ban ${r.aboutName} from sending messages in Nexus?`) || d.delchat && !confirm("Delete this report for good?")) return;
      b.disabled = true;
      try { await CHAT[d.ban ? "ban" : d.unban ? "unban" : d.done ? "done" : "del"](r); await loadRest(); show(tab); }
      catch (err) { console.warn("[admin]", err); b.disabled = false; b.textContent = "That didn't work. Try again"; }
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
