// Published language of Visitor State. Canvas: contexts/visitor-state-canvas.md
export { advance, BROWSER_EVENTS, landingGroupOf, regionOf } from "./progress.ts";
export { clearedCookies, cookieHeader, formatVisitor, optOutCookies, readVisitor, refuses } from "./cookie.ts";

/** What this context needs to know from the configuration. */
export interface VisitorRules {
  site: { homeCountry: string };
  sources: string[];
  flags?: ({ code: string; id: string } & Trigger)[];
  landingGroups?: Record<string, string[]>;
  cohorts: string[];
  cohortPairs?: [string, string][];
  experiment?: { variants: string[]; ends: string };
  funnels: Record<string, { code: string; steps: ({ id: string; optional?: boolean } & Trigger)[] }>;
}
/** Something a browser did, or the pattern a step or flag waits for. */
export interface Trigger { on: string; key?: string; path?: string }

/** The cookie, read. It never leaves the request it came with. */
export interface Visitor {
  lastSeen: string; entryWeek: string; source: string; landing: string; visits: number;
  progress: Record<string, number>; flags: Record<string, boolean>; variant: string | null;
}

/** Which periods this page view is the browser's first in. */
export interface VisitorFlags { newDay: boolean; newWeek: boolean; newMonth: boolean }

/** One attribute of a browser's cohort. Never a combination, unless declared. */
export interface CohortAttribute { dimension: string; value: string; entryWeek: string }

/** A step reached for the first time. */
export interface StepReached { funnel: string; step: string }

/** What one signal changed for one browser. */
export interface Change {
  visitor: Visitor;
  /** Only on a confirmed page view. */
  flags?: VisitorFlags;
  steps: StepReached[];
  /** The browser's attributes, to be counted one at a time. */
  attributes: CohortAttribute[];
  /** Attributes it has from now on: all of them at entry, later the changed ones. */
  entered: CohortAttribute[];
  /** Weeks since entry, on the first page view of a later week. */
  returnedAfter?: number;
  exposedTo?: string;
}
