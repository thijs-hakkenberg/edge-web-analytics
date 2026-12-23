// Edge Web Analytics. Start with createAnalytics; see docs/implementation-guide.md.
import type { AdaptersOf, AnalyticsEnv } from "./adapters.ts";
import { createCollector } from "./collector.ts";
import { type AnalyticsConfig, defineAnalytics } from "./configuration.ts";
import { createQueryWorker } from "./query.ts";
import { createSiteObject } from "./site-object.ts";

export type { Adapters, AdaptersOf, AnalyticsEnv } from "./adapters.ts";
export type { TotalsSource, Reading } from "./adoption-signals/index.ts";
export type { AnalyticsEvent, Archive } from "./collection/index.ts";
export { type AnalyticsConfig, ConfigurationError, defineAnalytics } from "./configuration.ts";
export type { Agent, Answer } from "./reporting/index.ts";
export type { SiteStore } from "./site-object.ts";
export { VERSION } from "./version.ts";

/**
 * Everything a deployment needs, for its two Workers:
 * - `SiteObject`, the storage object's class, exported by the Collector's Worker
 * - `collector`, that Worker's default export
 * - `query`, the default export of the Query Worker
 */
export function createAnalytics<Env extends AnalyticsEnv = AnalyticsEnv>({ config, adapters }: { config: AnalyticsConfig; adapters?: AdaptersOf<Env> }) {
  const checked = defineAnalytics(config);
  return { collector: createCollector<Env>(checked, adapters), query: createQueryWorker<Env>(adapters), SiteObject: createSiteObject<Env>(checked, adapters) };
}
