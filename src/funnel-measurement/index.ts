// Published language of Funnel Measurement. Canvas: contexts/funnel-measurement-canvas.md
import type { EventName } from "../collection/index.ts";

export { deriveSteps, splitChange } from "./split.ts";
export { projectFunnels } from "./projection.ts";
export { entrants, readRetention, readSteps, versionsSeen, wilson, type Count } from "./reads.ts";

export interface FunnelStep {
  id: string;
  on: EventName;
  key?: string;
  path?: string;
  after?: number;
  /** False when this step can't be tied to the previous one. */
  linked?: boolean;
  /** Counted on its own and never filled in from a later step. */
  optional?: boolean;
}
export interface FunnelDefinition { code: string; version: number; steps: FunnelStep[] }
export type Funnels = Record<string, FunnelDefinition>;

export interface ExperimentDefinition { id: string; variants: string[]; goal: string; samplePerVariant: number; ends: string }

export interface StepCount { funnel: string; version: number; entryWeek: string; dimension: string; value: string; step: string; total: number }
