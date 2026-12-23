// Runs on the site's pages. It returns the page view token and what the page
// declares in data-ewa-* attributes, and fails silently (ADR 018).
(() => {
  const meta = document.querySelector('meta[name="page-view"]');
  const script = document.currentScript;
  if (!meta || !script) return;
  const base = script.src.replace(/\/script\.js.*$/, "");
  const token = meta.content, started = Date.now();
  let sequence = 0, path = location.pathname, last = Promise.resolve(), left = false;

  const post = (body) => fetch(`${base}/report`, { method: "POST", body, keepalive: true, credentials: "same-origin" });
  // One at a time: each answer renews the cookie that the next report needs.
  const report = (type, more) => {
    const body = JSON.stringify({ token, type, sequence: sequence++, ...more });
    last = last.then(() => post(body)).then((r) => (r.status === 503 ? post(body) : r)).catch(() => {});
  };
  const custom = (key, fields) => key && report("custom", { key, ...(fields && { fields }) });
  const closest = (event, name) => (event.target instanceof Element ? event.target.closest(`[${name}]`)?.getAttribute(name) : null);

  report("confirmed");

  addEventListener("click", (event) => {
    custom(closest(event, "data-ewa-click"));
    if (closest(event, "data-ewa-opt-out") != null) last = last.then(() => fetch(`${base}/opt-out`, { method: "POST" })).catch(() => {});
  }, true);
  addEventListener("copy", (event) => custom(closest(event, "data-ewa-copy")), true);
  addEventListener("ewa", (event) => event.detail && custom(event.detail.key, event.detail.fields));

  const watch = () => {
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) if (isIntersecting) { observer.unobserve(target); custom(target.getAttribute("data-ewa-seen")); }
    });
    document.querySelectorAll("[data-ewa-seen]").forEach((element) => observer.observe(element));
  };
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", watch) : watch();

  const moved = () => {
    if (location.pathname === path) return;
    path = location.pathname;
    report("confirmed", { path });
  };
  for (const name of ["pushState", "replaceState"]) {
    const original = history[name];
    history[name] = function (...args) { const result = original.apply(this, args); moved(); return result; };
  }
  addEventListener("popstate", moved);
  addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden" || left) return;
    left = true;
    report("left", { visibleSeconds: Math.round((Date.now() - started) / 1000) });
  }, true);
})();
