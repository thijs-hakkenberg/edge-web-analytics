// Published language of Visitor State. Canvas: contexts/visitor-state-canvas.md

/** Which periods this page view is the browser's first in. */
export interface VisitorFlags { newDay: boolean; newWeek: boolean; newMonth: boolean }

/** One attribute of a browser's cohort. Never a combination, unless declared. */
export interface CohortAttribute { dimension: string; value: string; entryWeek: string }

/** A step reached for the first time. */
export interface StepReached { funnel: string; step: string }
