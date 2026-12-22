// The engine as a deployment builds it, with every default adapter.
import example from "../../examples/analytics.config.ts";
import { createAnalytics } from "../../src/index.ts";

const analytics = createAnalytics({ config: example as never, adapters: () => ({ origin: async () => new Response("<html><head></head><body>Hi</body></html>", { headers: { "content-type": "text/html", etag: "1" } }) }) });
export class SiteObject extends analytics.SiteObject {}
export default { fetch: (request, env, ctx) => (new URL(request.url).hostname === "analytics.example.org" ? analytics.query.fetch(request, env as never) : analytics.collector.fetch(request, env as never, ctx)) } satisfies ExportedHandler;
