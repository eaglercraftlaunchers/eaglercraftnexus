/* ============================================================
   EAGLERCRAFT NEXUS: installing the app (manifest.webmanifest: its own window, opening on the launcher).
   A browser installs the site that asks, so this has to run on the launcher's own address. The welcome page's
   "Install the app" buttons open the launcher with ?open=install, and openAsked in js/app.js calls NInstall.open().
   Chrome, Edge and other Chromium browsers hand over their install window ("beforeinstallprompt") when Nexus can be
   installed and isn't yet; it needs a click here, so the dialog has an Install button. Elsewhere it shows the steps.
   Already installed: Chrome and Edge 140+ can say so themselves (related_applications in the manifest). For older ones
   "nexus.installed" remembers it: set here, and by the app itself (js/app.js).
   ============================================================ */
(function () {
  const INST = "nexus.installed", ua = navigator.userAgent;
  let ask = null, asked = [];
  const setInst = on => { try { if (on) localStorage.setItem(INST, "1"); else localStorage.removeItem(INST); } catch (e) {} };
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); ask = e; setInst(false); asked.splice(0).forEach(f => f()); });
  addEventListener("appinstalled", () => { ask = null; setInst(true); });
  async function installed() {
    if (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: window-controls-overlay)").matches || navigator.standalone) return true;
    try { if (navigator.getInstalledRelatedApps && (await navigator.getInstalledRelatedApps()).length) return true; } catch (e) {}
    try { return !ask && !!localStorage.getItem(INST); } catch (e) { return false; }
  }

  /* computer browsers with no way to install a web app. Arc looks like Chrome but adds its own colours to the page; Opera says OPR. */
  const isArc = () => !!getComputedStyle(document.documentElement).getPropertyValue("--arc-palette-title").trim();
  const cant = () => !/Android|iPhone|iPad|iPod/.test(ua) && (/Firefox\/|OPR\/|Opera/.test(ua) || isArc());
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

  function dialog(title, text, steps, go) {
    const box = N.openModal(`<div class="up-pop" style="width:min(440px,100%);flex-direction:column;gap:14px"><button class="modal-x" data-close>${N.ICON.x}</button>
      <h2 style="margin:0;font-size:24px">${title}</h2><p class="muted" style="margin:0;line-height:1.5">${text}</p>
      ${steps.length ? `<ol style="margin:0;padding-left:22px;line-height:1.8">${steps.map(s => `<li>${s}</li>`).join("")}</ol>` : ""}
      <div style="display:flex;justify-content:flex-end;gap:10px">${go ? '<button class="btn" data-close>Not now</button><button class="btn btn-acc" id="inGo">Install</button>' : '<button class="btn btn-acc" data-close>Got it</button>'}</div></div>`);
    if (go) N.$("#inGo", box).onclick = go;
  }
  const steps = () => { const [text, list, title] = howTo(); dialog(title || "Install Nexus", text, list); };
  async function open() {
    if (await installed()) return dialog("Already installed", "Nexus is on this device. Open it from your apps.", []);
    /* the browser's install window can take a moment to be ready after the page opens */
    if (!ask && /Chrom(e|ium)\//.test(ua) && "onbeforeinstallprompt" in window && !cant()) await Promise.race([new Promise(ok => asked.push(ok)), new Promise(ok => setTimeout(ok, 2500))]);
    if (!ask) return steps();
    dialog("Install Nexus", "Nexus opens in its own window, straight on the launcher.", [], async () => {
      const e = ask; ask = null;  /* each one can be used once; the browser sends another if it's turned down */
      N.closeModal();
      try { await e.prompt(); await e.userChoice; } catch (err) { console.warn("[nexus] install", err); steps(); }
    });
  }
  window.NInstall = {open};
})();
