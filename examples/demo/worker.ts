// The Example Project's site, with the engine in front of it. In a deployment the
// two Workers are separate and the site is whatever already serves your domain.
import { createAnalytics } from "edge-web-analytics";
import { r2Archive } from "edge-web-analytics/adapters";
import config from "../analytics.config.ts";

interface Env { SITE: DurableObjectNamespace; ASSETS: Fetcher; EVENTS: R2Bucket; TOKEN_KEY: string; EVENT_KEY: string; AGENT_KEY: string }

const analytics = createAnalytics<Env>({
  config,
  adapters: (env) => ({
    // Injected: the site is a folder of files here, and the archive an R2 bucket.
    origin: (request) => env.ASSETS.fetch(request),
    archive: r2Archive(env.EVENTS),
  }),
});

export class SiteObject extends analytics.SiteObject {}

export default {
  fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    return pathname === "/mcp" || pathname.startsWith("/api/v1/") ? analytics.query.fetch(request, env) : analytics.collector.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
