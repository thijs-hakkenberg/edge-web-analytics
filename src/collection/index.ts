// Published language of Collection. Canvas: contexts/collection-canvas.md
import type { CohortAttribute, VisitorFlags } from "../visitor-state/index.ts";

export { isBot, describe, type Arrival, type ArrivalRules } from "./request.ts";
export { dressPage, issueToken, readToken, confirmable, usable, type PageView } from "./page-view.ts";
export { readReport, type Report, type ReportRules } from "./report.ts";
export { pageServed, reported, tagsOf, type ContentTags } from "./events.ts";
export { classify, expectConfirmation, sawProbe, stillPending, CLASSIFY_AFTER } from "./classification.ts";
export { accept, addToRollup, projectPages, readEvents, storedEvents, SPLIT_EVENTS } from "./store.ts";
export { freshness, lostEvents, readCombination, readRollup, referrers, recordGap, type Total } from "./reads.ts";
export { PAGE_SCRIPT } from "./generated/page-script.ts";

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

/** The archive of accepted events. A repeated event is harmless: readers go by ID. */
export interface Archive {
  append(events: AnalyticsEvent[]): Promise<void>;
  /** Everything ever appended. An archive that can't be read back can't be used to rebuild. */
  read?(): AsyncIterable<AnalyticsEvent[]>;
}
