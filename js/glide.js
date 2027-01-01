/* Nexus's dropdowns. A plain <select> keeps the value, and this puts a button and a menu in front of it: the highlight glides
   between the options, and an option with data-tag shows that small text beside it.
     NGlide(select, {onPick, tag})
   The select works as usual: read its value and listen to its change event. After setting its value or options from code,
   dispatch a change event on it, or call refresh() on what NGlide returns (no event then). onPick(value) also runs when the
   option that's already picked is clicked. tag: true shows the picked option's tag in the button too. The menu is added to <body>, so cards and popups can't cut it off.
   Looks are in css/nexus.css (.gs for the button, .gs-m for the menu). */
(() => {
  const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const GAP = 6, EDGE = 12, MAX = 340;
  const calm = matchMedia("(prefers-reduced-motion:reduce)");
  let uid = 0, shut = null, eat = false; /* shut: closes the open menu */

  window.NGlide = function (sel, o) {
    o = o || {};
    const wrap = document.createElement("span"), btn = document.createElement("button"), text = document.createElement("span");
    const id = "gs" + ++uid;
    wrap.className = "gs"; btn.type = "button"; btn.className = "gs-b";
    btn.append(text); btn.insertAdjacentHTML("beforeend", DOWN);
    const label = sel.getAttribute("aria-label") || (sel.labels[0] ? sel.labels[0].firstChild.textContent.trim() : "");
    for (const [k, v] of Object.entries({role: "combobox", "aria-haspopup": "listbox", "aria-expanded": "false", "aria-label": label})) btn.setAttribute(k, v);
    sel.replaceWith(wrap); wrap.append(btn, sel); sel.hidden = true;

    let menu = null, hl, items, at = -1, last = -1, typed = "", typedAt = 0, spaced = false, mx, my;
    const refresh = () => { const x = sel.selectedOptions[0]; text.textContent = x ? x.textContent + (o.tag && x.dataset.tag ? " (" + x.dataset.tag + ")" : "") : ""; btn.disabled = sel.disabled; };

    /* moves the highlight; jump: without gliding */
    function go(i, jump, show) {
      if (!items[i]) return;
      const el = items[i];
      if (jump) hl.style.transition = "none";
      hl.style.transform = `translateY(${el.offsetTop}px)`; hl.style.height = el.offsetHeight + "px";
      if (jump) { hl.offsetHeight; hl.style.transition = ""; }
      if (items[at]) items[at].classList.remove("at");
      el.classList.add("at"); at = last = i;
      btn.setAttribute("aria-activedescendant", el.id);
      if (show) {
        if (el.offsetTop - 5 < menu.scrollTop) menu.scrollTop = el.offsetTop - 5;
        else if (el.offsetTop + el.offsetHeight + 5 > menu.scrollTop + menu.clientHeight) menu.scrollTop = el.offsetTop + el.offsetHeight + 5 - menu.clientHeight;
      }
    }
    function place() {
      /* the page is zoomed on computers, so everything is measured in the menu's own pixels: filling the window gives the scale */
      menu.style.inset = "0";
      const full = menu.getBoundingClientRect(), z = full.width / menu.offsetWidth || 1, b = btn.getBoundingClientRect(), w = full.width / z, h = full.height / z;
      const r = {left: (b.left - full.left) / z, top: (b.top - full.top) / z, bottom: (b.bottom - full.top) / z, width: b.width / z};
      menu.style.inset = "";
      menu.style.minWidth = Math.min(r.width, w - EDGE * 2) + "px"; menu.style.maxWidth = w - EDGE * 2 + "px";
      const want = Math.min(menu.scrollHeight + 2, MAX), below = h - r.bottom - GAP - EDGE, above = r.top - GAP - EDGE;
      const up = want > below && above > below, tall = Math.min(want, up ? above : below);
      menu.style.maxHeight = tall + "px";
      menu.style.left = Math.max(EDGE, Math.min(r.left, w - EDGE - menu.offsetWidth)) + "px";
      menu.style.top = (up ? r.top - GAP - tall : r.bottom + GAP) + "px";
      menu.style.transformOrigin = up ? "50% 100%" : "50% 0";
    }
    function open() {
      if (shut) shut();
      menu = document.createElement("div");
      menu.className = "gs-m"; menu.id = id; menu.setAttribute("role", "listbox"); menu.setAttribute("aria-label", label);
      hl = document.createElement("i"); hl.className = "gs-hl"; menu.append(hl);
      items = [...sel.options].map((x, i) => {
        const el = document.createElement("div"), name = document.createElement("span");
        el.className = "gs-o"; el.id = id + "-" + i; el.setAttribute("role", "option"); el.setAttribute("aria-selected", x.selected);
        name.textContent = x.textContent; el.append(name);
        if (x.dataset.tag) { const t = document.createElement("small"); t.textContent = x.dataset.tag; el.append(t); }
        menu.append(el);
        return el;
      });
      document.body.append(menu);
      const on = m => items.indexOf(m.target.closest(".gs-o"));
      menu.onmousedown = e => e.preventDefault(); /* the keyboard focus stays on the button */
      /* only when the mouse itself moved, not when the list scrolled under it */
      menu.onpointermove = e => { if (e.pointerType !== "mouse" || (e.clientX === mx && e.clientY === my)) return; mx = e.clientX; my = e.clientY; const i = on(e); if (i >= 0 && i !== at) go(i); };
      menu.onpointerleave = e => { if (menu && e.pointerType === "mouse") go(sel.selectedIndex); };
      menu.onclick = e => { const i = on(e); if (i >= 0) pick(i); };
      place();
      btn.setAttribute("aria-expanded", "true"); btn.setAttribute("aria-controls", id);
      shut = close; at = -1;
      /* the highlight starts where it was left last time and glides to the picked option */
      if (items[last]) go(last, true);
      go(sel.selectedIndex, !items[last], true);
      if (!calm.matches) menu.animate({opacity: [0, 1], scale: [.96, 1]}, {duration: 180, easing: "cubic-bezier(.2,.9,.3,1)"});
    }
    function close() {
      if (!menu) return;
      const m = menu; menu = null; shut = null;
      btn.setAttribute("aria-expanded", "false"); btn.removeAttribute("aria-controls"); btn.removeAttribute("aria-activedescendant");
      m.style.pointerEvents = "none"; m.removeAttribute("id");
      if (calm.matches) m.remove();
      else m.animate({opacity: [1, 0], scale: [1, .97]}, {duration: 120, easing: "ease-in", fill: "forwards"}).onfinish = () => m.remove();
    }
    function pick(i) {
      const changed = sel.selectedIndex !== i;
      last = i; sel.selectedIndex = i; close(); refresh();
      if (changed) sel.dispatchEvent(new Event("change", {bubbles: true}));
      if (o.onPick) o.onPick(sel.value);
    }
    /* typing the start of an option goes to it */
    function seek(k) {
      const now = Date.now(); typed = now - typedAt > 700 ? k : typed + k; typedAt = now;
      const n = items.length, from = typed.length > 1 ? at : at + 1;
      for (let j = 0; j < n; j++) { const i = (from + j + n) % n; if (items[i].firstChild.textContent.trim().toLowerCase().startsWith(typed)) return go(i, false, true); }
    }

    btn.onclick = () => { btn.focus({preventScroll: true}); menu ? close() : open(); };
    btn.onblur = close;
    btn.onkeydown = e => {
      const k = e.key, letter = k.length === 1 && k !== " " && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!menu) {
        if (k === "ArrowDown" || k === "ArrowUp" || letter) { e.preventDefault(); open(); if (letter) seek(k.toLowerCase()); }
        return;
      }
      if (k === "Tab") { close(); return; }
      const to = {ArrowDown: Math.min(at + 1, items.length - 1), ArrowUp: Math.max(at - 1, 0), Home: 0, End: items.length - 1}[k];
      if (to != null) go(to, false, true);
      else if (k === "Enter" || k === " ") { spaced = k === " "; pick(at); }
      else if (k === "Escape") close();
      else if (letter) seek(k.toLowerCase());
      else return;
      e.preventDefault(); e.stopPropagation(); /* so Escape closes the menu and not the popup it's in */
    };
    /* Firefox presses a button when Space is let go, which would open the menu again */
    btn.onkeyup = e => { if (e.key === " " && spaced) { e.preventDefault(); spaced = false; } };
    close.has = t => wrap.contains(t) || menu.contains(t);
    sel.addEventListener("change", refresh);
    refresh();
    return {refresh, button: btn};
  };

  /* a press anywhere else closes the menu. On the dark area around a popup, that press doesn't also close the popup */
  document.addEventListener("pointerdown", e => { eat = false; if (shut && !shut.has(e.target)) { eat = e.target.id === "scrim"; shut(); } }, true);
  document.addEventListener("click", e => { if (eat) { eat = false; if (e.target.id === "scrim") { e.stopPropagation(); e.preventDefault(); } } }, true);
  document.addEventListener("scroll", e => { if (shut && !(e.target.classList && e.target.classList.contains("gs-m"))) shut(); }, true);
  for (const t of ["resize", "hashchange", "nexus:modalclose"]) addEventListener(t, () => { if (shut) shut(); });
})();
