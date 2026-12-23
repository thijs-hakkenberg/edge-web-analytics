// Published language of Reporting. Canvas: contexts/reporting-canvas.md
import type { Confidence } from "../collection/index.ts";

export { answer, listMetrics, Refusal, type AnswerRules, type Asked } from "./answer.ts";
export { agentOf, issueAccess, logQuery, readQueryLog, type Agent } from "./access.ts";
export { handleMcp, type Ask } from "./mcp.ts";
export { readToolRequest, TOOLS, type ToolRequest } from "./tools.ts";
export { VIEWS } from "./views.ts";

export interface MetricDefinition {
  id: string; name: string; definition: string; definition_version: number;
  unit: string; breakdowns: string[]; owner: "collection" | "funnel-measurement" | "adoption-signals";
  /** Breakdowns that may be asked for together. */
  combinations?: string[][];
  /** The tool that answers it, when not query_metric. */
  tool?: string;
}

export type Warning =
  | "small_sample" | "suppressed_rows" | "incomplete_period" | "unlinked_steps"
  | "sample_not_reached" | "version_changed" | "collection_gap";

export interface AnswerRow {
  dimensions: Record<string, string>; value: number | null; linked?: boolean;
  /** What the rate is a share of. */
  of?: number | null; rate?: number | null; interval?: [number, number];
}
/** Contract: contracts/output/answer.schema.json */
export interface Answer {
  metric: string;
  definition: string;
  definition_version: number;
  period: { from: string; to: string; timezone: "UTC" };
  fresh_as_of: string | null;
  complete: boolean;
  value: number | null;
  rows?: AnswerRow[];
  confidence: Confidence | "counted" | "estimated" | "external";
  warnings: Warning[];
  untrusted: { referrers?: string[]; paths?: string[]; hosts?: string[] };
}
