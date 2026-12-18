// Keep the dashboard URLs in one place so links and browser history agree.
const pagePaths = {
  performance: "/performance",
  operations: "/inventory",
  diagnosis: "/diagnosis",
  assurance: "/assurance",
  model: "/model",
};

export function readRoute() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const page = Object.entries(pagePaths).find(([, url]) => url === path);
  const dailyMatch = path.match(/^\/daily\/(\d+)$/);
  const day = dailyMatch ? Number(dailyMatch[1]) : 1;
  const isDaily = dailyMatch && day >= 1 && day <= 60;
  const params = new URLSearchParams(window.location.search);

  return {
    tab: isDaily ? "daily" : page?.[0] || "performance",
    day: isDaily ? day : 1,
    focus: isDaily ? params.get("product") : null,
    run: params.get("run"),
    // The home URL and unknown URLs go to the performance page.
    valid: Boolean(page || (isDaily && path === `/daily/${day}`)),
  };
}

export function routeUrl({ tab, day = 1, focus = null, run = null }) {
  const path =
    tab === "daily" ? `/daily/${day}` : pagePaths[tab] || pagePaths.performance;
  const params = new URLSearchParams();
  if (tab === "daily" && focus) params.set("product", focus);
  if (run) params.set("run", run);
  return path + (params.size ? `?${params}` : "");
}
