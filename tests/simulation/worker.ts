// The Worker that scenarios run against. The engine is the real one; what lies
// outside it is simulated through the adapters every deployment can use (ADR 028).
import { createAnalytics, defineAnalytics } from "../../src/index.ts";
import type { AnalyticsEvent } from "../../src/collection/index.ts";
import type { AnalyticsConfig } from "../../src/configuration.ts";
import type { SiteStore } from "../../src/site-object.ts";
import example from "../../examples/analytics.config.ts";

interface Env { SITE: DurableObjectNamespace; TOKEN_KEY: string; EVENT_KEY: string; AGENT_KEY: string }
interface World {
  name: string; now: number; broken: { unavailable?: boolean; delaySeconds?: number; until?: number } | null;
  cacheable: string[]; hosts: Record<string, { marker?: boolean; redirectsChecks?: boolean }>;
  checks: { url: string; followedRedirect: boolean }[]; totals: { service: string; key: string; detail?: string; value: number }[];
  seen: string[]; archive: AnalyticsEvent[]; spans: { name: string; attributes: string }[];
}
// One isolate runs the Workers and the storage object, so they can share this.
let world: World, working: Promise<unknown>[] = [];
const config = structuredClone(example) as AnalyticsConfig;

const PAGE = (path: string) => `<!doctype html><html lang="en"><head><title>Example Project</title></head><body><h1>${path}</h1><p data-ewa-only="a">Original</p><p data-ewa-only="b">Changed</p></body></html>`;

async function origin(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === "/widget.svg") return new Response("<svg xmlns='http://www.w3.org/2000/svg'/>", { headers: { "content-type": "image/svg+xml", "set-cookie": "site=1" } });
  if (pathname === "/pledge" && request.method === "POST") {
    const { euros } = await request.json<{ euros: number }>();
    return new Response("Thank you", { headers: { "edge-analytics-pledge": `id=${crypto.randomUUID()}; amount=${euros * 100}; currency=EUR` } });
  }
  if (!/^\/(docs\/.*|install|security|support|widget)?$/.test(pathname)) return new Response("Not found", { status: 404 });
  return new Response(PAGE(pathname), { headers: { "content-type": "text/html; charset=utf-8", etag: '"1"', "cache-control": world.cacheable.includes(pathname) ? "public, max-age=600" : "no-cache" } });
}

async function outside(url: string, init?: RequestInit): Promise<Response> {
  const { hostname, searchParams } = new URL(url);
  if (hostname === "cloudflare-dns.com") return Response.json({ Answer: searchParams.get("type") === "A" ? [{ type: 1, data: "203.0.113.7" }] : [] });
  const host = world.hosts[hostname];
  if (host?.redirectsChecks && init?.redirect !== "manual") { world.checks.push({ url, followedRedirect: true }); return new Response("elsewhere"); }
  world.checks.push({ url, followedRedirect: false });
  return host?.redirectsChecks ? new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }) : new Response(null, { status: host?.marker ? 200 : 404 });
}

/** The storage object, slow or gone when the scenario says so. */
function site(env: Env): SiteStore {
  const real = env.SITE.getByName(world.name) as unknown as SiteStore;
  const { broken, now } = world;
  if (!broken || (broken.until && now >= broken.until)) return real;
  return new Proxy(real, { get: (_, method: keyof SiteStore) => async (...args: never[]) => {
    if (broken.unavailable) throw new Error("The storage object is unavailable");
    // A tenth of a second stands for half a second, which is still far beyond what a page may take.
    await scheduler.wait(broken.delaySeconds! * 200);
    return (real[method] as (...a: never[]) => unknown)(...args);
  } });
}

const analytics = createAnalytics<Env>({
  config,
  adapters: (env) => ({
    now: () => world.now, origin, first: async (key) => !world.seen.includes(key) && world.seen.push(key) > 0, fetch: outside, site: () => site(env),
    archive: { append: async (events) => { world.archive.push(...events); }, async *read() { for (let n = 0; n < world.archive.length; n += 500) yield world.archive.slice(n, n + 500); } },
    totals: [{ service: "simulated", read: async () => world.totals }],
    trace: (name, attributes, run) => { world.spans.push({ name, attributes: JSON.stringify(attributes) }); return run(); },
  }),
});

export class Site extends analytics.SiteObject {
  /** Maintenance runs when a scenario lets time pass, not when the real clock does. */
  async wakeWithin() {}
  async dump(table: string) { return this.ctx.storage.sql.exec(`SELECT * FROM ${table}`).toArray(); }
  async everything() {
    const tables = this.ctx.storage.sql.exec<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_cf%' ESCAPE '\\'").toArray();
    return JSON.stringify(tables.map(({ name }) => this.ctx.storage.sql.exec(`SELECT * FROM ${name}`).toArray()));
  }
  async tick() { await this.alarm(); }
  async totalsNow() { await this.readTotals(); }
  async damage(tables: string[]) { for (const table of tables) this.ctx.storage.sql.exec(`DELETE FROM ${table} WHERE rowid % 2 = 0 OR rowid = 1`); }
  async archiveNow() { await this.archive(); }
}

const controls: Record<string, (body: any, env: Env) => Promise<unknown>> = {
  async reset({ name, now }) {
    working = [];
    for (const key of Object.keys(config)) delete (config as unknown as Record<string, unknown>)[key];
    Object.assign(config, structuredClone(example));
    world = { name, now, broken: null, cacheable: [], hosts: {}, checks: [], totals: [], seen: [], archive: [], spans: [] };
  },
  async time({ now }) { world.now = now; },
  async settle() { for (let batch = working; batch.length; batch = working) { working = []; await Promise.all(batch); } },
  async cacheable({ path }) { world.cacheable.push(path); },
  async broken(how) { world.broken = { ...how, ...(how.forMinutes && { until: world.now + how.forMinutes * 60_000 }) }; },
  async deploy(next) {
    try { Object.assign(config, defineAnalytics(next)); return { accepted: true, message: "" }; } catch (error) { return { accepted: false, message: (error as Error).message }; }
  },
  async host({ host, ...how }) { world.hosts[host] = how; },
  async total(reading) { world.totals.push(reading); },
  async world() { return world; },
  async object({ method, args = [] }, env) { return (env.SITE.getByName(world.name) as any)[method](...args); },
};

export default {
  async fetch(sent: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Cloudflare says where a request comes from; here a header does.
    const request = new Request(sent, { cf: { country: sent.headers.get("x-simulated-country") ?? "NL" } });
    const url = new URL(request.url);
    if (url.hostname === "control.example.org") return Response.json((await controls[url.pathname.slice(1)]!(await request.json(), env)) ?? null);
    if (url.hostname === "analytics.example.org") return analytics.query.fetch(request, env);
    return analytics.collector.fetch(request, env, { passThroughOnException: () => ctx.passThroughOnException(), waitUntil: (work) => { working.push(work); ctx.waitUntil(work); } });
  },
};
