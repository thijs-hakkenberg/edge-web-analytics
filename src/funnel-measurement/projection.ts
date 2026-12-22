import type { AnalyticsEvent } from "../collection/index.ts";
import type { Sql } from "../kernel/index.ts";

/** Everything it needs is in the event, so a rebuild gives the same counts (ADR 015). */
export function projectFunnels(sql: Sql, { name, cohort, funnel, data }: AnalyticsEvent) {
  if (!cohort) return;
  const { dimension, value, entryWeek } = cohort;
  if (name === "funnel_step" && funnel)
    sql.exec(`INSERT INTO funnel_cohort (funnel, version, entry_week, dimension, value, step, total) VALUES (?, ?, ?, ?, ?, ?, 1)
      ON CONFLICT DO UPDATE SET total = total + 1`, funnel.id, funnel.version, entryWeek, dimension, value, funnel.step);
  else if (name === "cohort_entered" || name === "experiment_exposed" || name === "returned")
    sql.exec(`INSERT INTO retention_cohort (entry_week, dimension, value, weeks_since, total) VALUES (?, ?, ?, ?, 1)
      ON CONFLICT DO UPDATE SET total = total + 1`, entryWeek, dimension, value, name === "returned" ? Number(data!.weeks_since) : 0);
}
