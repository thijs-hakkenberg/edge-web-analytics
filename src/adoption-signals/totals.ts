import type { AnalyticsEvent } from "../collection/index.ts";
import { dayOf, rows, type Sql, timeOf } from "../kernel/index.ts";

/** A running total another service reports, such as downloads of one version. */
export interface Reading { key: string; detail?: string; value: number }
export interface TotalsSource { service: string; read(): Promise<Reading[]> }

const plain = (text: string) => text.replace(/[^A-Za-z0-9._+-]/g, "_").slice(0, 60);

export async function readTotals(source: TotalsSource, now: number): Promise<AnalyticsEvent[]> {
  const service = plain(source.service);
  return (await source.read()).filter(({ value }) => Number.isFinite(value)).map(({ key, detail = "", value }) => ({
    // The value is part of the ID, so a second reading on one day is kept too. The highest wins.
    id: `total:${service}:${plain(key)}:${plain(detail)}:${dayOf(now)}:${value}`, schema: 1, name: "external_total", at: timeOf(now),
    data: { service, key: plain(key), detail: plain(detail), value },
  }));
}

/** The latest reading of each total up to a day. Readings are totals, so they are never added over time. */
export const externalTotals = (sql: Sql, until: string) =>
  rows<{ service: string; key: string; value: number }>(sql, `SELECT service, key, sum(value) AS value FROM external_total t
    WHERE day = (SELECT max(day) FROM external_total WHERE service = t.service AND key = t.key AND detail = t.detail AND day <= ?)
    GROUP BY service, key ORDER BY service, key`, until);
