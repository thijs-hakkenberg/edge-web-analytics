// The Collector Worker. It stands in front of the site, and the page always wins (ADR 018).
import { type Adapters, type AdaptersOf, type AnalyticsEnv, resolveAdapters } from "./adapters.ts";
import { automated, fundraiserClicked, installFetched, installRan, PLEDGE_HEADER, pledgeMade, readDownload, readPledge, showsMarker, widgetHostOf } from "./adoption-signals/index.ts";
import { type AnalyticsEvent, type Arrival, confirmable, describe, dressPage, isBot, issueToken, PAGE_SCRIPT, pageServed, readReport, readToken, reported, usable } from "./collection/index.ts";
import type { AnalyticsConfig } from "./configuration.ts";
import { splitChange } from "./funnel-measurement/index.ts";
import { dayOf, hourOf, HOUR } from "./kernel/index.ts";
import type { Gap } from "./site-object.ts";
import { advance, type Change, clearedCookies, cookieHeader, optOutCookies, readVisitor, refuses, regionOf } from "./visitor-state/index.ts";

type Waiting = Pick<ExecutionContext, "waitUntil" | "passThroughOnException">;
interface Visit { request: Request; url: URL; env: AnalyticsEnv; ctx: Waiting; adapters: Adapters }

const status = (code: number, headers?: HeadersInit) => new Response(null, { status: code, ...(headers && { headers }) });
const redirect = (to: string) => status(302, { location: to, "cache-control": "no-store" });

export function createCollector<Env extends AnalyticsEnv>(config: AnalyticsConfig, adaptersOf?: AdaptersOf<Env>) {
  const { basePath: base } = config.site;
  // What this isolate failed to store. The next success reports it, so that data health shows the gap.
  let gap: Gap | null = null;

  async function record({ adapters }: Visit, events: AnalyticsEvent[]) {
    const reported = gap;
    try {
      await adapters.site().accept(events, reported ? { ...reported, to: adapters.now() } : undefined);
      if (gap === reported) gap = null;
    } catch (error) {
      gap = { from: gap?.from ?? adapters.now(), to: adapters.now(), lost: (gap?.lost ?? 0) + events.length };
      throw error;
    }
  }
  /** For everything the visitor doesn't wait for. A failure is remembered and never shown. */
  const later = (visit: Visit, work: () => Promise<unknown>) => visit.ctx.waitUntil(Promise.resolve().then(work).catch(() => {}));

  const split = (visit: Visit, change: Change | null, seed: string) =>
    change ? splitChange(change, { seed, key: visit.env.EVENT_KEY ?? "", now: visit.adapters.now(), funnels: config.funnels }) : Promise.resolve([]);
  const visitorOf = (request: Request) => (refuses(request.headers) ? null : readVisitor(request.headers.get("cookie"), config));

  // --- pages

  function variantFor(request: Request, now: number): { shown: string | null; assigned: string | null } {
    const { experiment } = config;
    if (!experiment || dayOf(now) > experiment.ends) return { shown: null, assigned: null };
    if (refuses(request.headers)) return { shown: experiment.variants[0]!, assigned: null };
    const variant = visitorOf(request)?.variant ?? experiment.variants[crypto.getRandomValues(new Uint32Array(1))[0]! % experiment.variants.length]!;
    return { shown: variant, assigned: variant };
  }

  async function page(visit: Visit): Promise<Response> {
    const { request, env, adapters } = visit;
    const response = await adapters.origin(request);
    if (response.headers.has(PLEDGE_HEADER)) return pledge(visit, response);
    if (request.method !== "GET" || response.status !== 200 || !/^text\/html\b/i.test(response.headers.get("content-type") ?? "")) return response;
    try {
      const now = adapters.now(), arrival = describe(request, config), { shown, assigned } = variantFor(request, now);
      const view = { id: crypto.randomUUID(), servedAt: now, path: arrival.path, source: arrival.source, visit: arrival.visit, variant: assigned };
      const token = await issueToken(env.TOKEN_KEY ?? "", view);
      const dressed = dressPage(response, { token, base, variant: shown });
      later(visit, () => record(visit, [pageServed(view, arrival, config.content)]));
      return dressed;
    } catch (error) {
      console.error("page not counted", error instanceof Error ? error.message : "unknown");
      return response;
    }
  }

  // --- reports

  async function report(visit: Visit): Promise<Response> {
    const { request, env, adapters } = visit;
    if (request.method !== "POST") return status(405);
    if (!(await adapters.allow(request))) return status(429);
    const sent = readReport(await request.text(), config);
    if (!sent) return status(400);
    const view = await readToken(env.TOKEN_KEY ?? "", sent.token), now = adapters.now();
    const first = sent.type === "confirmed" && sent.sequence === 0;
    if (!view || !(first ? confirmable(view, now) : usable(view, now))) return status(403);

    const arrival: Arrival = describe(request, config), refused = refuses(request.headers), path = sent.path ?? view.path;
    const change = refused || sent.type === "left" ? null : advance(visitorOf(request), {
      at: now, on: sent.type === "custom" ? "custom" : "page_confirmed", key: sent.key, path, country: arrival.country,
      source: view.source, visit: first && view.visit, variant: view.variant,
    }, config);
    const event = reported(view, sent, { now, arrival, flags: change?.flags, content: config.content });
    try {
      // Waiting costs the page nothing, and a cookie that says "counted" must not outrun the count.
      await record(visit, [event, ...(await split(visit, change, event.id))]);
    } catch {
      return status(503);
    }
    const response = status(204, { "cache-control": "no-store" });
    if (change) response.headers.append("set-cookie", cookieHeader(change.visitor, config));
    else if (refused && /(^|;\s*)vs=/.test(request.headers.get("cookie") ?? "")) for (const cookie of clearedCookies()) response.headers.append("set-cookie", cookie);
    return response;
  }

  function optOut({ request }: Visit): Response {
    if (request.method !== "POST") return status(405);
    const response = status(204, { "cache-control": "no-store" });
    for (const cookie of optOutCookies()) response.headers.append("set-cookie", cookie);
    return response;
  }

  function probe(visit: Visit): Response {
    const token = visit.url.pathname.slice(`${base}/probe/`.length).replace(/\.css$/, "");
    later(visit, async () => {
      const view = await readToken(visit.env.TOKEN_KEY ?? "", token);
      if (view && confirmable(view, visit.adapters.now())) await visit.adapters.site().probe({ id: view.id, servedAt: view.servedAt });
    });
    return new Response("", { headers: { "content-type": "text/css", "cache-control": "no-store" } });
  }

  // --- signals from outside the page

  const region = (request: Request) => regionOf(describe(request, config).country, config.site.homeCountry);
  const counts = (request: Request) => request.method === "GET" && !isBot(request.headers);

  function installScript(visit: Visit, to: string): Response {
    if (counts(visit.request)) later(visit, () => record(visit, [installFetched(visit.adapters.now(), region(visit.request))]));
    return redirect(to);
  }
  function download(visit: Visit): Response {
    const found = readDownload(visit.url.pathname, config.install!);
    if (!found) return status(400);
    const { target, counts: install } = found;
    if (install && counts(visit.request)) later(visit, () => record(visit, [installRan(visit.adapters.now(), { ...install, region: region(visit.request), automated: automated(visit.request) })]));
    return redirect(target);
  }

  async function widget(visit: Visit): Promise<Response> {
    const { request, adapters } = visit, host = widgetHostOf(request.headers, new URL(config.site.origin).hostname);
    if (host && request.method === "GET") later(visit, async () => {
      // One request an hour per host and location reaches storage.
      if (!(await adapters.first(`${host} ${hourOf(adapters.now())}`, HOUR / 1000))) return;
      if ((await adapters.site().sight(host)) && (await showsMarker(host, config.widget!.marker, adapters.fetch))) await adapters.site().verified(host);
    });
    // Viewers get the image and nothing else (ADR 017).
    const image = await adapters.origin(new Request(request.url, { method: request.method }));
    const response = new Response(image.body, image);
    response.headers.delete("set-cookie");
    return response;
  }

  /** The cookie of a browser that has one, moved on by a click or a pledge (ADR 030). */
  function moveOn(visit: Visit, on: "fundraiser_clicked" | "pledge_made"): Change | null {
    const { request, adapters } = visit;
    return advance(visitorOf(request), { at: adapters.now(), on, source: "", visit: false, country: describe(request, config).country }, config);
  }
  function outbound(visit: Visit, to: string): Response {
    const response = redirect(to);
    try {
      const change = visit.request.method === "GET" ? moveOn(visit, "fundraiser_clicked") : null;
      if (change?.steps.length) {
        later(visit, async () => record(visit, [fundraiserClicked(visit.adapters.now(), change.visitor.source), ...(await split(visit, change, crypto.randomUUID()))]));
        response.headers.append("set-cookie", cookieHeader(change.visitor, config));
      }
    } catch { /* the redirect matters more */ }
    return response;
  }
  function pledge(visit: Visit, original: Response): Response {
    const response = new Response(original.body, original), pledged = readPledge(original.headers.get(PLEDGE_HEADER));
    response.headers.delete(PLEDGE_HEADER);
    try {
      if (pledged && response.ok) {
        const change = moveOn(visit, "pledge_made"), event = pledgeMade(pledged, visit.adapters.now(), change?.visitor.source ?? "direct");
        later(visit, async () => record(visit, [event, ...(await split(visit, change, event.id))]));
        if (change) response.headers.append("set-cookie", cookieHeader(change.visitor, config));
      }
    } catch { /* the pledge is stored, and that matters more */ }
    return response;
  }

  function route(visit: Visit): [string, () => Response | Promise<Response>] {
    const { pathname } = visit.url, { install, widget: shown, redirects } = config;
    if (pathname === `${base}/report`) return ["report", () => report(visit)];
    if (pathname === `${base}/script.js`) return ["script", () => new Response(PAGE_SCRIPT, { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } })];
    if (pathname === `${base}/opt-out`) return ["opt_out", () => optOut(visit)];
    if (pathname.startsWith(`${base}/probe/`)) return ["probe", () => probe(visit)];
    if (install && pathname === install.script) return ["install_script", () => installScript(visit, install.scriptTarget)];
    if (install && pathname.startsWith(`${install.downloads}/`)) return ["download", () => download(visit)];
    if (shown && pathname === shown.path) return ["widget", () => widget(visit)];
    const outward = redirects && Object.hasOwn(redirects, pathname) ? redirects[pathname] : undefined;
    return outward ? ["outbound", () => outbound(visit, outward.to)] : ["page", () => page(visit)];
  }

  return {
    async fetch(request: Request, env: Env, ctx: Waiting): Promise<Response> {
      // Should the code below fail in a way it doesn't foresee, the request goes to the origin.
      ctx.passThroughOnException();
      const adapters = resolveAdapters(env, adaptersOf);
      const [name, run] = route({ request, url: new URL(request.url), env, ctx, adapters });
      return adapters.trace(`collection.${name}`, {}, run);
    },
  };
}
