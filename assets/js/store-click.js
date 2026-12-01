/* store_click: one GA4 event for every app-store click on the site.
 * Fires on clicks of links to apps.apple.com, play.google.com or /get/.
 * Never delays or blocks navigation (beacon transport, no preventDefault).
 * /get/index.html sends the same event itself before its redirect. */
(function () {
  function placementOf(url) {
    var p = url.searchParams;
    var v = p.get("ct") || p.get("utm_campaign") || "";
    v = v.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 100);
    return v || "unknown";
  }

  function storeOf(url) {
    var h = url.hostname.toLowerCase();
    if (h === "apps.apple.com") return "ios";
    if (h === "play.google.com") return "android";
    var sameSite = url.origin === location.origin || /(^|\.)interviewcoachuk\.com$/.test(h);
    if (sameSite && /^\/get(\/(index\.html)?)?$/.test(url.pathname)) return "auto";
    return null;
  }

  function onClick(e) {
    if (e.type === "auxclick" && e.button !== 1) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    var store = storeOf(url);
    if (!store || typeof window.gtag !== "function") return;
    try {
      window.gtag("event", "store_click", {
        store: store,
        placement: placementOf(url),
        page: location.pathname,
        transport_type: "beacon"
      });
    } catch (err) { /* never break the click */ }
  }

  document.addEventListener("click", onClick, true);
  document.addEventListener("auxclick", onClick, true);
})();
