import { MINUTE, rows, type Sql, timeOf } from "../kernel/index.ts";
import type { AnalyticsEvent, Confidence } from "./index.ts";

export const CLASSIFY_AFTER = 30 * MINUTE;

const UNCONFIRMED = "NOT EXISTS (SELECT 1 FROM events WHERE id = ?1 || ':0')";

/** The served event, the probe and the report may arrive in any order. */
export function expectConfirmation(sql: Sql, event: AnalyticsEvent) {
  if (event.name === "page_served") sql.exec(`INSERT INTO page_pending (page_view_id, served_at) SELECT ?1, ?2 WHERE ${UNCONFIRMED} ON CONFLICT DO NOTHING`, event.pageViewId!, event.at);
  if (event.name === "page_confirmed") sql.exec("DELETE FROM page_pending WHERE page_view_id = ?", event.pageViewId!);
}
export const sawProbe = (sql: Sql, view: { id: string; servedAt: number }) => {
  sql.exec(`INSERT INTO page_pending (page_view_id, served_at, probe_loaded) SELECT ?1, ?2, 1 WHERE ${UNCONFIRMED} ON CONFLICT DO UPDATE SET probe_loaded = 1`, view.id, timeOf(view.servedAt));
};
export const stillPending = (sql: Sql) => rows<{ n: number }>(sql, "SELECT count(*) AS n FROM page_pending")[0]!.n;

const judge = (bot: unknown, navigation: unknown, probe: number): Confidence => (bot ? "bot_or_agent" : navigation && probe ? "likely_human" : "unknown");

/** Judges page views that have been silent for 30 minutes (ADR 016). */
export function classify(sql: Sql, now: number, limit = 500): AnalyticsEvent[] {
  const silent = rows<{ id: string; probe: number; served: string; body: string | null }>(sql,
    `SELECT p.page_view_id AS id, p.probe_loaded AS probe, p.served_at AS served, e.body AS body
     FROM page_pending p LEFT JOIN events e ON e.id = p.page_view_id || ':s' WHERE p.served_at <= ? LIMIT ?`, timeOf(now - CLASSIFY_AFTER), limit);
  for (const { id } of silent) sql.exec("DELETE FROM page_pending WHERE page_view_id = ?", id);
  // A page view whose served event was lost was never counted, so it gets no class.
  return silent.filter(({ body }) => body).map(({ id, probe, served, body }) => {
    const { data = {} } = JSON.parse(body!) as AnalyticsEvent;
    return { id: `${id}:c`, schema: 1, name: "page_classified", at: timeOf(now), pageViewId: id, confidence: judge(data.bot, data.navigation, probe), data: { served } };
  });
}
