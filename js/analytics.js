/* ============================================================
   EAGLERCRAFT NEXUS: Google Analytics (page views only).
   Nexus has its own Google Analytics property, separate from Feather Launcher's. Its measurement ID is GA_ID.
   If GA_ID is empty, or on localhost, nothing is loaded and nothing is sent.

   The launcher is one page that switches views with the #hash, so each view is sent as its own page, e.g. ".../versions".
   Only the view's name is sent: the rest of the hash can hold a friend's name (#messages/<name>).
   For that reason, and so views aren't counted twice, turn off "Page changes based on browser history events" in the
   property (Admin > Data streams > the web stream > Enhanced measurement > gear > Page views > advanced settings).
   Loaded before js/app.js, which fires "nexus:view".
   ============================================================ */
(function () {
  const GA_ID = "G-YPFKPSP8XV";
  if (!/^G-[A-Z0-9]+$/.test(GA_ID) || !/^https?:$/.test(location.protocol) || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  const root = new URL(".", location.href).href;
  /* the welcome page (index.html) is the site's own address; the launcher's Home is ".../home" */
  const page = v => ({page_location: root + (v === "welcome" ? "" : v), page_title: v === "home" || v === "welcome" ? document.title : "Nexus: " + v[0].toUpperCase() + v.slice(1)});

  let last = "", ready = false;
  addEventListener("nexus:view", e => {
    const v = e.detail;
    if (v === last) return;
    last = v;
    if (!ready) {
      ready = true;
      gtag("js", new Date());
      gtag("config", GA_ID);
      gtag("set", page(v));
      return;  /* Google's script counts the first view itself, even with send_page_view: false (it ignores the page's own config) */
    }
    gtag("set", page(v));  /* so automatic events (time on page, clicks) use the clean address too */
    gtag("event", "page_view", page(v));
  });

  const s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
  document.head.appendChild(s);
})();
