/* ============================================================
   EAGLERCRAFT NEXUS: the music on Home.
   It plays quietly while Home is open, and fades out when a game is launched, when another page or tab is opened, and for as
   long as a game is running. Browsers block sound until the first click or key press on the page, so it starts then.
   The speaker at the top right of Home mutes it, and the slider beside it is its volume (on phones the slider is only in
   Settings > Game). Both are kept in "nexus.settings": music (on or off) and musicVol (0 to 100).
   While it's muted the song isn't downloaded at all.
   TRACK's license asks for its credit, which Settings > Game shows: change it together with the file.
   ============================================================ */
(function () {
  const {$, $$, esc, S} = window.N;
  const TRACK = {file: "music/home.mp3", name: "Sleep (piano only)", by: "Scott Buckley", site: "https://www.scottbuckley.com.au", license: "CC BY 4.0", terms: "https://creativecommons.org/licenses/by/4.0/"};
  const LOUD = .6, IN = 2.5, OUT = .9; /* the slider's 100%, and seconds to fade in and out */
  const DEFAULT = S.settings.musicVol || 40; /* when it's turned back on after the slider was at 0 */
  let el = null, ctx = null, gain = null, blocked = false, playing = false, stopT = 0;

  const level = () => { const v = S.settings.musicVol / 100; return v * v * LOUD; }; /* squared: closer to how loud it sounds */
  const wanted = () => S.settings.music && S.settings.musicVol > 0 && !document.hidden && $(".view-home").classList.contains("on") && !NGame.launching() && !NGame.running();

  function build() {
    el = new Audio(TRACK.file); el.loop = true;
    /* iPhones and iPads ignore an audio element's own volume, so it's set here */
    ctx = new (window.AudioContext || window.webkitAudioContext)(); gain = ctx.createGain(); gain.gain.value = 0;
    ctx.createMediaElementSource(el).connect(gain); gain.connect(ctx.destination);
  }
  function fade(to, secs) {
    const g = gain.gain, t = ctx.currentTime, now = g.value;
    g.cancelScheduledValues(t); g.setValueAtTime(now, t); g.linearRampToValueAtTime(to, t + secs);
  }
  async function update() {
    const on = wanted();
    if (on === playing) return;
    if (!on) {
      playing = false; fade(0, OUT);
      clearTimeout(stopT); stopT = setTimeout(() => { el.pause(); ctx.suspend(); }, OUT * 1000 + 60);
      return;
    }
    if (blocked) return;
    clearTimeout(stopT); playing = true;
    try {
      if (!el) build();
      ctx.resume(); await el.play();
      if (playing) fade(level(), IN);
    } catch (e) {
      playing = false;
      if (e.name === "NotAllowedError") blocked = true; /* no click yet */
      else if (e.name !== "AbortError") console.warn("[music]", e);
    }
  }
  /* on window, so it runs after the page's own click handlers: a first click on Launch or on the speaker doesn't start it */
  for (const t of ["click", "keydown"]) addEventListener(t, () => { if (blocked) { blocked = false; update(); } });

  function set(patch) {
    S.settings = Object.assign(S.settings, patch); paint();
    if (playing && wanted()) fade(level(), .1);
    update();
  }
  /* the speaker and slider on Home, and the ones in Settings when it's open */
  function paint() {
    const {music, musicVol: vol} = S.settings, on = music && vol > 0;
    $$("[data-music]").forEach(b => { b.setAttribute("aria-pressed", !on); b.classList.toggle("off", !on); b.title = on ? "Mute music" : "Play music"; });
    $$("[data-musicvol]").forEach(r => { r.value = music ? vol : 0; });
  }
  document.addEventListener("click", e => {
    if (!e.target.closest("[data-music]")) return;
    const s = S.settings, on = s.music && s.musicVol > 0;
    set({music: !on, musicVol: s.musicVol || DEFAULT});
  });
  document.addEventListener("input", e => { if (e.target.matches("[data-musicvol]")) set({music: +e.target.value > 0, musicVol: +e.target.value}); });

  for (const t of ["nexus:view", "nexus:game", "nexus:launching"]) addEventListener(t, update);
  document.addEventListener("visibilitychange", update);
  addEventListener("storage", e => { if (e.key === "nexus.settings") { paint(); if (playing && wanted()) fade(level(), .1); update(); } });

  const ICON = '<svg viewBox="0 0 24 24"><path d="M5 9v6h4l5 4V5L9 9z"/><path class="w" d="M17 9a4 4 0 0 1 0 6"/><path class="m" d="m17 9.5 5 5M22 9.5l-5 5"/></svg>';
  window.NMusic = {
    controls: () => `<span class="mu"><button type="button" data-music aria-label="Mute music">${ICON}</button><input type="range" min="0" max="100" step="1" data-musicvol aria-label="Music volume"></span>`,
    credit: () => `“${esc(TRACK.name)}” by <a href="${TRACK.site}" target="_blank" rel="noopener">${esc(TRACK.by)}</a>, released under <a href="${TRACK.terms}" target="_blank" rel="noopener">${TRACK.license}</a>. Made smaller for Nexus.`,
    paint
  };
  $("#homeMusic").innerHTML = NMusic.controls();
  paint(); update();
})();
