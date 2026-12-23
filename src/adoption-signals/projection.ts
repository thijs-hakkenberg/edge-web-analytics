import { addToRollup, type AnalyticsEvent } from "../collection/index.ts";
import type { Sql } from "../kernel/index.ts";

export function projectSignals(sql: Sql, { name, at, source, data = {} }: AnalyticsEvent) {
  const { host, version, platform, region, automated, currency } = data;
  if (name === "install_fetched") addToRollup(sql, at, "install_script_fetches", { region });
  if (name === "install_ran") addToRollup(sql, at, "installs", { version, platform, region, automated });
  if (name === "fundraiser_clicked") addToRollup(sql, at, "fundraiser_clicks", { source });
  if (name === "pledge_made") {
    addToRollup(sql, at, "pledges", { source });
    addToRollup(sql, at, "pledged_amount", { currency }, Number(data.amount), false);
  }
  // Written so that the order of events doesn't matter, because a rebuild has another order.
  if (name === "widget_host_seen")
    sql.exec(`INSERT INTO widget_host (host, first_seen, last_seen) VALUES (?, ?, ?)
      ON CONFLICT (host) DO UPDATE SET first_seen = min(first_seen, excluded.first_seen), last_seen = max(last_seen, excluded.last_seen)`, String(host), String(data.first_seen), at);
  if (name === "widget_host_verified")
    sql.exec("INSERT INTO widget_host (host, first_seen, last_seen, verified_at) VALUES (?, ?, ?, ?) ON CONFLICT (host) DO UPDATE SET verified_at = excluded.verified_at", String(host), "9999", "", at);
  if (name === "external_total")
    sql.exec(`INSERT INTO external_total (service, key, detail, day, value) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT DO UPDATE SET value = max(value, excluded.value)`, String(data.service), String(data.key), String(data.detail), at.slice(0, 10), Number(data.value));
}
