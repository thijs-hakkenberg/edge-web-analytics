// The configuration file's shape. It composes the contexts' definitions, so no
// context may import it: each receives its own part.
// Contract: contracts/input/analytics-config.schema.json
import type { EventName } from "./collection/index.ts";
import type { ExperimentDefinition, FunnelDefinition } from "./funnel-measurement/index.ts";

export interface AnalyticsConfig {
  site: { origin: string; homeCountry: string; basePath: string };
  sources: string[];
  customEvents?: { key: string; fields?: string[] }[];
  flags?: { code: string; id: string; on: EventName; key?: string; path?: string }[];
  landingGroups?: Record<string, string[]>;
  cohorts: string[];
  cohortPairs?: [string, string][];
  content?: Record<string, { topic: string; intent: string; audience: string }>;
  experiment?: ExperimentDefinition;
  funnels: Record<string, FunnelDefinition>;
  install?: { script: string; downloads: string; releaseBase: string; countedFiles: string; scriptTarget: string };
  widget?: { path: string; marker: string };
  redirects?: Record<string, { to: string; event: "fundraiser_clicked" }>;
}
