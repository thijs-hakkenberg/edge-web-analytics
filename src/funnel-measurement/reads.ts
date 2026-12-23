// What Reporting may ask of Funnel Measurement. Entry weeks are inclusive.
import { rows, type Sql } from "../kernel/index.ts";

export interface Count { entryWeek: string; value: string; step: string; total: number }
interface Weeks { from: string; to: string }

export const readSteps = (sql: Sql, funnel: string, version: number, weeks: Weeks, dimension: string) =>
  rows<Count>(sql, `SELECT entry_week AS entryWeek, value, step, total FROM funnel_cohort
    WHERE funnel = ? AND version = ? AND entry_week BETWEEN ? AND ? AND dimension = ? ORDER BY 1, 2, 3`, funnel, version, weeks.from, weeks.to, dimension);

export const versionsSeen = (sql: Sql, funnel: string, weeks: Weeks) =>
  rows<{ version: number }>(sql, "SELECT DISTINCT version FROM funnel_cohort WHERE funnel = ? AND entry_week BETWEEN ? AND ? ORDER BY 1", funnel, weeks.from, weeks.to).map(({ version }) => version);

export const readRetention = (sql: Sql, weeks: Weeks, dimension: string) =>
  rows<{ entryWeek: string; value: string; weeksSince: number; total: number }>(sql, `SELECT entry_week AS entryWeek, value, weeks_since AS weeksSince, total
    FROM retention_cohort WHERE entry_week BETWEEN ? AND ? AND dimension = ? ORDER BY 1, 2, 3`, weeks.from, weeks.to, dimension);

/** Browsers that came to have an attribute: the fair base for later steps (ADR 013). */
export const entrants = (sql: Sql, weeks: Weeks, dimension: string) => readRetention(sql, weeks, dimension).filter(({ weeksSince }) => weeksSince === 0);

/** 95% Wilson score interval. It stays sensible for small numbers and rates near zero. */
export function wilson(successes: number, trials: number): [number, number] {
  if (!trials) return [0, 1];
  const z = 1.959964, p = successes / trials, z2 = (z * z) / trials;
  const middle = (p + z2 / 2) / (1 + z2), half = (z * Math.sqrt((p * (1 - p)) / trials + z2 / (4 * trials))) / (1 + z2);
  return [Math.max(0, middle - half), Math.min(1, middle + half)];
}
