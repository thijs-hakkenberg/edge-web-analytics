import { rows, type Sql } from "../kernel/index.ts";
import type { AnalyticsEvent, EventName } from "./index.ts";

/** Events that describe one attribute of a browser, and can't be tied to a page view. */
export const SPLIT_EVENTS: EventName[] = ["funnel_step", "cohort_entered", "returned", "experiment_exposed"];

/** Stores the events that are new, and returns those. */
export function accept(sql: Sql, events: AnalyticsEvent[]): AnalyticsEvent[] {
  return events.filter((event) =>
    rows(sql, "INSERT INTO events (id, name, at, path, source, body) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING RETURNING id",
      event.id, event.name, event.at, event.path ?? null, event.source ?? null, JSON.stringify(event)).length > 0);
}

export function addToRollup(sql: Sql, at: string, metric: string, dimensions: Record<string, unknown>, amount = 1, total = true) {
  const values = Object.entries(dimensions).filter(([, value]) => value !== undefined && value !== null);
  for (const [dimension, value] of [...(total ? [["all", ""]] : []), ...values])
    sql.exec(`INSERT INTO rollup_hourly (hour, metric, dimension, value, total) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (hour, metric, dimension, value) DO UPDATE SET total = total + excluded.total`, at.slice(0, 13), metric, String(dimension), String(value), amount);
}

export function projectPages(sql: Sql, event: AnalyticsEvent) {
  const { at, data = {}, visitor, confidence } = event;
  if (event.name === "page_classified") return addToRollup(sql, String(data.served), "page_views", { confidence }, 1, false);
  if (event.name !== "page_served" && event.name !== "page_confirmed") return;
  const place = { country: event.country, device: event.device };
  const page = { path: event.path, ...place, topic: data.topic, intent: data.intent, audience: data.audience };
  if (event.name === "page_served" || data.within) addToRollup(sql, at, "page_views", page);
  if (event.name === "page_served") return;
  const seen = { source: event.source, ...place };
  addToRollup(sql, at, "page_views", { confidence }, 1, false);
  addToRollup(sql, at, "confirmed_page_views", { ...page, source: event.source });
  if (data.visit) addToRollup(sql, at, "visits", { ...page, source: event.source });
  if (visitor?.newDay) addToRollup(sql, at, "unique_daily", seen);
  if (visitor?.newWeek) addToRollup(sql, at, "unique_weekly", seen);
  if (visitor?.newMonth) addToRollup(sql, at, "unique_monthly", seen);
}

export const readEvents = (sql: Sql, limit: number) =>
  rows<{ body: string }>(sql, "SELECT body FROM events WHERE archived = 0 ORDER BY id LIMIT ?", limit).map(({ body }) => JSON.parse(body) as AnalyticsEvent);

/** All stored events in pages, by ID. */
export function* storedEvents(sql: Sql, page = 500): Generator<AnalyticsEvent[]> {
  let after = "";
  for (;;) {
    const events = rows<{ body: string }>(sql, "SELECT body FROM events WHERE id > ? ORDER BY id LIMIT ?", after, page).map(({ body }) => JSON.parse(body) as AnalyticsEvent);
    if (!events.length) return;
    yield events;
    after = events.at(-1)!.id;
  }
}
