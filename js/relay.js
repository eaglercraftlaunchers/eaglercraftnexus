/* ============================================================
   EAGLERCRAFT NEXUS: Relay, the friends chat page (#relay, #relay/<chat id>).
   Laid out like Instagram's messages: chats on the left with the newest message and an unread dot, the open chat on
   the right with grouped bubbles. On phones the list and the chat are separate screens.

   This file only draws the page; friends and messages come from js/friends.js (window.NFriends).
   ============================================================ */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const MAX = NFriends.MAX, BREAK = 3600000, CHATS = () => NFriends.friends;   /* a time is shown when this long passes between messages */
  const EMOJI = "😀 😂 🤣 😊 😍 😎 🤔 😭 😡 😱 🥳 😴 👍 👎 👋 🙏 👏 💪 🔥 ✨ 💯 ❤️ 💜 💀 🎮 ⚔️ 🏹 ⛏️ 💎 🧱 🐔 🏆".split(" ");
  const I = {
    more: '<svg viewBox="0 0 24 24"><g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></g></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    smile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c.8 1.3 2 2 3.5 2s2.7-.7 3.5-2M9 9.5v.5M15 9.5v.5"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M7 14.5l3.3-3.5 2.4 2 4.3-3.5-3.3 4-2.4-2z"/></svg>'
  };
  let chat = null;   /* the open one: {id, f, h, msgs, pending, bad} */
  const drafts = new Map();

  const face = f => `<span class="av"><img src="${esc(f.face || "data:,")}" alt="" onerror="N_headFail(this)"></span>`;
  const title = f => f.nick || f.name;
  const short = t => { const s = (Date.now() - t) / 1000;
    return s < 60 ? "now" : s < 3600 ? Math.floor(s / 60) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : s < 604800 ? Math.floor(s / 86400) + "d" : Math.floor(s / 604800) + "w"; };
  function when(t) {
    const d = new Date(t), now = new Date(), time = d.toLocaleTimeString([], {hour: "numeric", minute: "2-digit"});
    const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
    if (days <= 0) return "Today " + time;
    if (days === 1) return "Yesterday " + time;
    return (days < 7 ? d.toLocaleDateString([], {weekday: "short"}) : d.toLocaleDateString([], {month: "short", day: "numeric", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric"})) + " " + time;
  }
  /* one to three emoji and nothing else: shown big, without a bubble */
  const bigEmoji = t => { const s = t.replace(/\s/g, ""); return s && [...new Intl.Segmenter().segment(s)].length <= 3 && /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f)+$/u.test(s); };
  const wanted = () => { try { return location.hash.startsWith("#relay/") ? decodeURIComponent(location.hash.slice(7)) : ""; } catch (e) { return ""; } };

  /* ---------- the list ---------- */
  function paintList(all) {
    const q = ($("#rlSearch").value || "").trim().toLowerCase(), id = chat && chat.id;
    const list = all.filter(f => !q || f.name.toLowerCase().includes(q) || (f.nick || "").toLowerCase().includes(q))
      .sort((a, b) => !!b.pinned - !!a.pinned || (b.last ? b.last.t : 0) - (a.last ? a.last.t : 0));
    const row = f => {
      const l = f.last, sub = l ? `<span>${l.mine ? "You: " : ""}${esc(l.text)}</span><em>· ${short(l.t)}</em>` : `<span>No messages yet</span>`;
      return `<a class="rl-it${f.id === id ? " on" : ""}${f.unread ? " new" : ""}" href="#relay/${encodeURIComponent(f.id)}"${f.id === id ? ' aria-current="true"' : ""}>${face(f)}
        <span class="t"><b>${esc(title(f))}</b><small>${sub}</small></span>${f.unread ? '<i class="rl-dot" role="img" aria-label="New message"></i>' : ""}</a>`;
    };
    $("#rlGroups").innerHTML =
      (all.length ? `<h2 class="rl-sec">Messages</h2>` : "") +
      (list.length ? list.map(row).join("") : `<p class="rl-none">${q ? `No chats found for “${esc(q)}”.` : "No friends to chat with yet. Press the + button to add someone by their username."}</p>`);
  }

  /* ---------- the open chat ---------- */
  function close() { if (chat && chat.h) chat.h.close(); chat = null; }
  function openChat(f) {
    close();
    const c = chat = {id: f.id, f, h: null, msgs: null, pending: [], bad: ""};
    $("#rlChat").innerHTML = `
      <div class="rl-head"><a class="rl-back" href="#relay" aria-label="Back to chats">${I.back}</a><span class="rl-who"></span>
        <button type="button" class="rl-more" aria-haspopup="true" aria-label="More options">${I.more}</button></div>
      <div class="rl-msgs" role="log" aria-label="Messages with ${esc(title(f))}"></div>
      <form class="rl-in">
        <button type="button" class="rl-emo" aria-label="Emoji" aria-expanded="false">${I.smile}</button>
        <textarea rows="1" maxlength="${MAX}" placeholder="Message…" aria-label="Message ${esc(title(f))}"></textarea>
        <button type="button" class="rl-heart" aria-label="Send a heart">${I.heart}</button>
        <button type="submit" class="rl-send" hidden>Send</button>
        <div class="rl-emos" hidden>${EMOJI.map(e => `<button type="button">${e}</button>`).join("")}</div>
      </form>`;
    paintHead(f); paintMsgs(true);
    const form = $("#rlChat form"), ta = $("textarea", form), emos = $(".rl-emos", form), emo = $(".rl-emo", form);
    const showEmos = on => { emos.hidden = !on; emo.setAttribute("aria-expanded", on); };
    const typed = () => {
      drafts.set(f.id, ta.value);
      ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
      const some = !!ta.value.trim(); $(".rl-send", form).hidden = !some; $(".rl-heart", form).hidden = some;
    };
    ta.value = drafts.get(f.id) || ""; typed();
    ta.oninput = typed;
    ta.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
    form.onsubmit = e => { e.preventDefault(); const t = ta.value.trim(); if (!t) return; ta.value = ""; typed(); showEmos(false); send(c, t); };
    $(".rl-heart", form).onclick = () => send(c, "❤️");
    emo.onclick = () => showEmos(emos.hidden);
    emos.onclick = e => { const b = e.target.closest("button"); if (!b || ta.value.length + b.textContent.length > MAX) return; ta.setRangeText(b.textContent, ta.selectionStart, ta.selectionEnd, "end"); typed(); ta.focus(); };
    $(".rl-msgs").onclick = e => { const b = e.target.closest("[data-retry]"); if (!b) return; const p = c.pending.find(x => x.id === b.dataset.retry); if (p) { c.pending = c.pending.filter(x => x !== p); send(c, p.text); } };
    c.h = NFriends.open(f.id, list => { if (chat !== c) return; c.msgs = list; c.bad = ""; paintMsgs(); }, () => { if (chat === c && !c.msgs) { c.bad = "Messages couldn't load. Check your internet."; paintMsgs(); } });
    if (matchMedia("(hover:hover)").matches) ta.focus({preventScroll: true});
    $("#rlChat .rl-more").onclick = e => menu(e.currentTarget, c);
  }
  function send(c, text) {
    const p = {id: "p" + Math.random().toString(36).slice(2), text, mine: true, t: Date.now(), wait: true};
    c.pending.push(p); paintMsgs(true);
    c.h.send(text).then(() => { c.pending = c.pending.filter(x => x !== p); }, e => { p.wait = false; p.fail = e && e.nice ? e.message : "Not sent"; }).then(() => { if (chat === c) paintMsgs(true); });
  }
  /* report or block, from the ••• button */
  const REASONS = ["Bullying or mean messages", "Swearing or rude messages", "Asking for personal info", "Spam", "Something else"];
  function menu(btn, c) {
    const old = $(".rl-menu"); if (old) { old.remove(); return; }
    const p = document.createElement("div"); p.className = "pop rl-menu"; p.dataset.temp = "1";
    p.innerHTML = `<button type="button" data-a="report">Report messages</button><button type="button" data-a="block" class="r">Block</button>`;
    btn.parentNode.append(p);
    p.onclick = e => {
      const a = e.target.dataset.a; if (!a) return; p.remove();
      if (a === "report") report(c);
      else if (confirm(`Block ${c.f.name}? You won't be friends anymore and they can't message you. To undo it, add their username again.`)) NFriends.remove(c.f).then(() => { location.hash = "#relay"; N.toast("Blocked " + c.f.name); }, () => N.toast("Couldn't block them. Check your internet and try again."));
    };
  }
  function report(c) {
    const box = N.openModal(`<form class="up-pop rl-report"><button type="button" class="modal-x" data-close aria-label="Close">${N.ICON.x}</button><h2>Report ${esc(c.f.name)}</h2>
      <p class="muted">The launcher's owner will be able to read this chat. ${esc(c.f.name)} isn't told.</p>
      ${REASONS.map((r, i) => `<label><input type="radio" name="why" value="${esc(r)}" ${i ? "" : "checked"}>${esc(r)}</label>`).join("")}
      <textarea maxlength="500" rows="3" placeholder="Anything else? (optional)" aria-label="Anything else?"></textarea>
      <button type="submit" class="btn btn-red">Send report</button></form>`);
    box.onsubmit = async e => {
      e.preventDefault(); const b = $("[type=submit]", box); b.disabled = true;
      try { await NFriends.report(c.f, new FormData(box).get("why"), $("textarea", box).value.trim(), c.h.recent()); N.closeModal(); N.toast("Report sent. Thank you."); }
      catch (err) { console.warn("[relay] report", err); b.disabled = false; N.toast("Couldn't send the report. Try again."); }
    };
  }
  function paintHead(f) {
    const h = face(f) + `<span><b>${esc(title(f))}</b>${f.nick ? `<small>${esc(f.name)}</small>` : ""}</span>`, box = $("#rlChat .rl-who");
    if (box && box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; }
  }
  function paintMsgs(toEnd) {
    const box = $("#rlChat .rl-msgs"), c = chat; if (!box || !c) return;
    const stick = toEnd || box.scrollHeight - box.scrollTop - box.clientHeight < 80, f = c.f;
    const list = (c.msgs || []).concat(c.pending);
    let out = `<div class="rl-top">${face(f)}<b>${esc(title(f))}</b>${f.nick ? `<small>${esc(f.name)}</small>` : ""}</div>`;
    if (c.bad) out += `<p class="rl-hint">${esc(c.bad)}</p>`;
    else if (!c.msgs) out += `<p class="rl-hint">Loading…</p>`;
    else if (!list.length) out += `<p class="rl-hint">No messages yet. Say hi!</p>`;
    list.forEach((m, i) => {
      const a = list[i - 1], b = list[i + 1];
      const gap = !a || m.t - a.t > BREAK, first = gap || a.mine !== m.mine, last = !b || b.mine !== m.mine || b.t - m.t > BREAK;
      if (gap) out += `<p class="rl-day">${esc(when(m.t))}</p>`;
      out += `<div class="rl-m${m.mine ? " me" : ""}${first ? " first" : ""}${last ? " last" : ""}${m.wait ? " wait" : ""}">${m.mine ? "" : last ? face(f) : '<span class="av"></span>'}<span class="${bigEmoji(m.text) ? "big" : "bub"}" title="${esc(when(m.t))}">${esc(m.text)}</span></div>`;
      if (m.fail) out += `<button type="button" class="rl-fail" data-retry="${m.id}">${esc(m.fail)}. Tap to try again</button>`;
    });
    box.innerHTML = out;
    if (stick) box.scrollTop = box.scrollHeight;
  }

  /* ---------- the page ---------- */
  function paint() {
    if (!location.hash.startsWith("#relay")) return;
    const all = CHATS(), id = wanted(), f = all.find(x => x.id === id);
    $(".view-relay").classList.toggle("has-chat", !!f);
    if (!f) {
      close();
      $("#rlChat").innerHTML = `<div class="rl-start">${I.chat}<b>Your messages</b><span>Pick a friend to open your chat with them.</span></div>`;
    } else if (!chat || chat.id !== id) openChat(f);
    else { chat.f = f; paintHead(f); }
    paintList(all);
  }
  /* signed out, or friends aren't ready: app.js shows its own note in the chat side */
  function lock(html) { close(); $("#rlGroups").innerHTML = ""; $("#rlChat").innerHTML = html; $(".view-relay").classList.add("has-chat"); }
  $("#rlSearch").oninput = () => { if (NFriends.state === "ready") paintList(CHATS()); };
  addEventListener("nexus:view", e => { if (e.detail !== "relay") close(); });
  window.NRelay = {paint, lock};
})();
