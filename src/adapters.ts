// What a deployment can replace (ADR 028). Every adapter has a default.
import { tracing } from "cloudflare:workers";
import type { TotalsSource } from "./adoption-signals/index.ts";
import type { Archive } from "./collection/index.ts";
import type { Agent } from "./reporting/index.ts";
import type { SiteStore } from "./site-object.ts";

/** Bindings the engine expects. Your own Env may hold more. */
export interface AnalyticsEnv {
  SITE: DurableObjectNamespace;
  /** Signs page view tokens. Collector only. */
  TOKEN_KEY?: string;
  /** Keys the IDs of split events. Collector only. */
  EVENT_KEY?: string;
  /** Signs agents' access tokens. Query Worker only. */
  AGENT_KEY?: string;
}

export interface Adapters {
  now(): number;
  /** The site behind the Collector. Default: the request goes on to the zone's origin, through Cloudflare's cache. */
  origin(request: Request): Promise<Response>;
  /** Requests to other services: marker checks. */
  fetch(url: string, init?: RequestInit): Promise<Response>;
  /** The storage object. Default: one object, in the EU jurisdiction. */
  site(): SiteStore;
  /** Where events go before they are 90 days old. Without one they are deleted then, and counts can't be rebuilt. */
  archive?: Archive;
  /** Running totals of other services, read once a day. */
  totals: TotalsSource[];
  /** Who asks. Default: a token signed with AGENT_KEY. */
  authenticate?(request: Request): Promise<Agent | null>;
  /** False refuses a report. Put a rate limit here. */
  allow(request: Request): Promise<boolean>;
  /** True the first time a key is seen within the period, at least per location. It spares storage repeated widget requests. */
  first(key: string, seconds: number): Promise<boolean>;
  /** Wraps a piece of work in a span. Attributes never hold personal data. */
  trace<T>(name: string, attributes: Record<string, string | number | boolean>, run: () => T): T;
}
export type AdaptersOf<Env> = (env: Env) => Partial<Adapters>;

/** The local runtime has no jurisdictions and says so. Any other failure is a failure: data must not end up elsewhere. */
function inEurope(site: DurableObjectNamespace): DurableObjectNamespace {
  try {
    return site.jurisdiction("eu");
  } catch (error) {
    if (error instanceof Error && error.message.includes("not implemented in workerd")) return site;
    throw error;
  }
}

export function resolveAdapters<Env extends AnalyticsEnv>(env: Env, given?: AdaptersOf<Env>): Adapters {
  return {
    now: () => Date.now(),
    origin: (request) => fetch(request),
    fetch: (url, init) => fetch(url, init),
    site: () => inEurope(env.SITE).getByName("site") as unknown as SiteStore,
    totals: [],
    allow: async () => true,
    first: async (key, seconds) => {
      const cache = await caches.open("edge-web-analytics"), address = `https://seen.invalid/${encodeURIComponent(key)}`;
      if (await cache.match(address)) return false;
      await cache.put(address, new Response("seen", { headers: { "cache-control": `max-age=${seconds}` } }));
      return true;
    },
    trace: (name, attributes, run) => tracing.enterSpan(name, (span) => { span.setAttributes(attributes); return run(); }),
    ...given?.(env),
  };
}
