/* ============================================================
   EAGLERCRAFT NEXUS: play counts and problem reports, both read by the owner on admin.html.
   Saved in the Firebase project Nexus shares with FeatherLauncher, but in Nexus's own collections, so the two launchers'
   numbers never mix. The rules are in firestore.rules in the featherlauncher repo.
   - nexusplays/<build> = {n, v, b}: how many times a build was launched. Nothing about the player is sent.
   - nexusreports/<id> = {v, b, kind, text, info, t}: what someone wrote in "Report a problem". No name or account is sent.
   NFeedback.countPlay(v, b) is called when a game launches (js/game.js), NFeedback.open({id, build, kind}) shows the form.
   ============================================================ */
(function () {
  const DB = "projects/featherlauncher-30f99/databases/(default)/documents";
  const URL_COMMIT = "https://firestore.googleapis.com/v1/" + DB + ":commit?key=AIzaSyADEYd26wKDZPGBy0tG_KyStpOYIokHWH8";
  const str = (s, n) => ({stringValue: String(s || "").slice(0, n)});
  async function commit(write, keepalive) {
    const r = await fetch(URL_COMMIT, {method: "POST", keepalive: !!keepalive, headers: {"Content-Type": "application/json"}, body: JSON.stringify({writes: [write]})});
    if (!r.ok) throw new Error("HTTP " + r.status);
  }

  /* once per build in each browser tab, so relaunching after a crash or a quit doesn't count again */
  function countPlay(v, b) {
    const id = [v.id, b.label].filter(Boolean).join("-").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase(), seen = "nexus.play." + id;
    try { if (sessionStorage.getItem(seen)) return; sessionStorage.setItem(seen, "1"); } catch (e) {}
    commit({
      update: {name: `${DB}/nexusplays/${id}`, fields: {v: str(v.id, 40), b: str(b.label, 40)}}, updateMask: {fieldPaths: ["v", "b"]},
      updateTransforms: [{fieldPath: "n", increment: {integerValue: "1"}}]
    }, true).catch(e => console.warn("[nexus] play count", e));
  }

  /* ---------- report a problem ---------- */
  const KINDS = ["Won't load or stuck loading", "Black or blank screen", "Can't join a server", "Crashes or freezes", "Laggy or slow", "Name or skin is wrong", "Something else"];
  const MIN = 15, MAX = 1200;
  function device() {
    const ua = navigator.userAgent, m = re => (re.exec(ua) || [])[1];
    const br = m(/Edg\/(\d+)/) ? "Edge " + m(/Edg\/(\d+)/) : m(/OPR\/(\d+)/) ? "Opera " + m(/OPR\/(\d+)/) : m(/Firefox\/(\d+)/) ? "Firefox " + m(/Firefox\/(\d+)/)
      : m(/Chrome\/(\d+)/) ? "Chrome " + m(/Chrome\/(\d+)/) : m(/Version\/([\d.]+).*Safari/) ? "Safari " + m(/Version\/([\d.]+).*Safari/) : "Unknown browser";
    const os = /CrOS/.test(ua) ? "ChromeOS" : /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Unknown OS";
    return br + " on " + os + (navigator.deviceMemory ? ", " + navigator.deviceMemory + " GB memory" : "");
  }

  function open(opt) {
    opt = opt || {};
    const {$, esc, load, save, toast, openModal, closeModal, ICON, S, buildOf} = window.N;
    const cur = window.NGame && NGame.current(), last = (load("nexus.stats", {}) || {}).last;
    const vid = opt.id || (cur ? cur.id : last ? last.id : "");
    const err = window.NGame && NGame.lastError ? NGame.lastError() : null;   /* {id, text} of the last game's error */
    const box = openModal(`<form class="up-pop rp" id="rpForm" novalidate><button type="button" class="modal-x" data-close aria-label="Close">${ICON.x}</button>
      <h2>Report a problem</h2>
      <label>What's broken?<select id="rpV"><option value="">Nexus itself (pages, buttons, sign-in)</option>${ALL_VERSIONS.map(v => `<option value="${esc(v.id)}" ${v.id === vid ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select></label>
      <label>What happened?<select id="rpK">${KINDS.map(k => `<option ${k === opt.kind ? "selected" : ""}>${esc(k)}</option>`).join("")}</select></label>
      <label>Tell us more<textarea id="rpT" maxlength="${MAX}" rows="5" placeholder="What were you doing when it went wrong?" aria-describedby="rpErr"></textarea></label>
      <p class="login-err" id="rpErr" role="alert"></p>
      <p class="muted" id="rpInfo"></p>
      <div class="rp-go"><button type="submit" class="btn btn-acc" id="rpSend">Send report</button></div></form>`);
    const pickErr = () => err && err.text && err.id === $("#rpV", box).value ? err.text : "";
    const info = () => { $("#rpInfo", box).textContent = `Your browser and device (${device()})${pickErr() ? " and the game's error message are" : " are"} sent with it. Your name and account aren't.`; };
    NGlide($("#rpV", box)); NGlide($("#rpK", box));
    $("#rpV", box).onchange = info; info();
    $("#rpT", box).focus();
    box.onsubmit = async e => {
      e.preventDefault();
      const say = t => { $("#rpErr", box).textContent = t; }, text = $("#rpT", box).value.trim(), btn = $("#rpSend", box);
      if (text.length < MIN) { say(`Tell us what happened in at least ${MIN} characters.`); $("#rpT", box).focus(); return; }
      if (Date.now() - load("nexus.lastReport", 0) < 60000) { say("You just sent a report. Wait a minute before sending another."); return; }
      const v = findVersion($("#rpV", box).value), b = v && (cur && cur.id === v.id ? cur.build : buildOf(v, S.vset(v.id).build).label);
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      say(""); btn.disabled = true; btn.textContent = "Sending…";
      try {
        await commit({
          update: {name: `${DB}/nexusreports/${id}`, fields: {v: str(v ? v.id : "launcher", 40), b: str(b, 40), kind: str($("#rpK", box).value, 60), text: str(text, MAX),
            info: str(device() + (pickErr() ? "\nGame error: " + pickErr() : ""), 600)}},
          currentDocument: {exists: false}, updateTransforms: [{fieldPath: "t", setToServerValue: "REQUEST_TIME"}]
        });
        save("nexus.lastReport", Date.now());
        if (box.isConnected) closeModal();
        toast("Thanks! Your report was sent");
      } catch (e2) {
        console.warn("[nexus] report", e2);
        say("Couldn't send it. Check your internet and try again."); btn.disabled = false; btn.textContent = "Send report";
      }
    };
  }
  window.NFeedback = {countPlay, open};
})();
