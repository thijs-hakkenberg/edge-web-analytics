// What Reporting may ask of Collection. Periods are whole UTC days, both included.
import { DAY, dayOf, rows, type Sql, startOfDay, timeOf } from "../kernel/index.ts";
import { SPLIT_EVENTS } from "./store.ts";

export interface Total { values: string[]; total: number }
interface Period { from: string; to: string }
const after = (period: Period) => dayOf(startOfDay(period.to) + DAY);

export function readRollup(sql: Sql, metric: string, period: Period, dimension = "all", value?: string): Total[] {
  return rows<{ value: string; total: number }>(sql,
    `SELECT value, sum(total) AS total FROM rollup_hourly WHERE metric = ? AND dimension = ? AND hour >= ? AND hour < ? ${value === undefined ? "" : "AND value = ?"}
     GROUP BY value ORDER BY total DESC, value LIMIT 100`, metric, dimension, period.from, after(period), ...(value === undefined ? [] : [value]))
    .map((row) => ({ values: [row.value], total: row.total }));
}

const EVENTS: Record<string, string> = {
  page_views: "(name = 'page_served' OR (name = 'page_confirmed' AND json_extract(body, '$.data.within')))",
  confirmed_page_views: "name = 'page_confirmed'",
  visits: "name = 'page_confirmed' AND json_extract(body, '$.data.visit')",
};
const COLUMNS: Record<string, string> = { path: "path", source: "source", country: "json_extract(body, '$.country')", device: "json_extract(body, '$.device')" };

/** Two dimensions together. Rollups don't hold these, so this reads the stored events of the last 90 days. */
export function readCombination(sql: Sql, metric: string, period: Period, [a, b]: [string, string]): Total[] {
  return rows<{ a: string | null; b: string | null; total: number }>(sql,
    `SELECT ${COLUMNS[a]} AS a, ${COLUMNS[b]} AS b, count(*) AS total FROM events WHERE ${EVENTS[metric]} AND at >= ? AND at < ? GROUP BY 1, 2 ORDER BY total DESC, 1, 2 LIMIT 100`, period.from, after(period))
    .map((row) => ({ values: [row.a ?? "unknown", row.b ?? "unknown"], total: row.total }));
}

export const referrers = (sql: Sql, period: Period, limit = 10) =>
  rows<{ host: string }>(sql, `SELECT json_extract(body, '$.data.referrer') AS host FROM events WHERE name = 'page_served' AND at >= ? AND at < ? AND host IS NOT NULL
    GROUP BY host ORDER BY count(*) DESC, host LIMIT ?`, period.from, after(period), limit).map(({ host }) => host);

/** Time of the newest event whose time is exact. */
export const freshness = (sql: Sql) =>
  rows<{ at: string | null }>(sql, `SELECT max(at) AS at FROM events WHERE name NOT IN (${SPLIT_EVENTS.map((name) => `'${name}'`).join()})`)[0]!.at;

export const recordGap = (sql: Sql, gap: { from: number; to: number; lost: number }) =>
  { sql.exec("INSERT INTO collection_gap (started, ended, lost) VALUES (?, ?, ?)", timeOf(gap.from), timeOf(gap.to), gap.lost); };
export const lostEvents = (sql: Sql, period: Period) =>
  rows<{ lost: number | null }>(sql, "SELECT sum(lost) AS lost FROM collection_gap WHERE ended >= ? AND started < ?", period.from, after(period))[0]!.lost ?? 0;
