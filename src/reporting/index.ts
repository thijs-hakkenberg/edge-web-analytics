// Published language of Reporting. Canvas: contexts/reporting-canvas.md
import type { Confidence } from "../collection/index.ts";

export interface MetricDefinition {
  id: string; name: string; definition: string; definition_version: number;
  unit: string; breakdowns: string[]; owner: "collection" | "funnel-measurement" | "adoption-signals";
}

export type Warning =
  | "small_sample" | "suppressed_rows" | "incomplete_period" | "unlinked_steps"
  | "sample_not_reached" | "version_changed" | "collection_gap";

/** Contract: contracts/output/answer.schema.json */
export interface Answer {
  metric: string;
  definition: string;
  definition_version: number;
  period: { from: string; to: string; timezone: "UTC" };
  fresh_as_of: string | null;
  complete: boolean;
  value: number | null;
  rows?: { dimensions: Record<string, string>; value: number | null; linked?: boolean }[];
  confidence: Confidence | "counted" | "estimated" | "external";
  warnings: Warning[];
  untrusted: { referrers?: string[]; paths?: string[]; hosts?: string[] };
}
