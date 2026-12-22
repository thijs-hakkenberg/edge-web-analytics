// Published language of Collection. Canvas: contexts/collection-canvas.md
import type { CohortAttribute, VisitorFlags } from "../visitor-state/index.ts";

export type EventName =
  | "page_served" | "page_confirmed" | "page_classified" | "page_left"
  | "funnel_step" | "cohort_entered" | "returned" | "experiment_exposed"
  | "install_fetched" | "install_ran"
  | "widget_host_seen" | "widget_host_verified"
  | "pledge_made" | "fundraiser_clicked" | "external_total"
  | "custom";

export type Confidence = "confirmed" | "likely_human" | "bot_or_agent" | "unknown";

/** An accepted event. Contract: contracts/output/analytics-event.schema.json */
export interface AnalyticsEvent {
  id: string;
  schema: 1;
  name: EventName;
  at: string;
  source?: string;
  pageViewId?: string;
  path?: string;
  country?: string;
  device?: "desktop" | "mobile" | "tablet";
  confidence?: Confidence;
  visitor?: VisitorFlags;
  funnel?: { id: string; version: number; step: string };
  cohort?: CohortAttribute;
  data?: Record<string, string | number | boolean>;
}
