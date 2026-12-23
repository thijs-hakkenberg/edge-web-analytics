import { env, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import type { AnalyticsEvent } from "../../src/collection/index.ts";
import { timeOf } from "../../src/kernel/index.ts";
import type { SiteObject } from "./harness.ts";

const site = (name: string) => (env as unknown as { SITE: DurableObjectNamespace<SiteObject> }).SITE.getByName(name);
const count = (name: string, query: string) => runInDurableObject(site(name), (_, state) => state.storage.sql.exec<{ n: number }>(query).one().n);
const served = (id: string, at = Date.now()): AnalyticsEvent => ({ id: `${id}:s`, schema: 1, name: "page_served", at: timeOf(at), pageViewId: id, path: "/", data: { bot: false, navigation: true } });

describe("the storage object", () => {
  it("creates every table of the storage contract", async () => {
    const tables = await runInDurableObject(site("tables"), (_, state) => state.storage.sql.exec<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite%' ORDER BY name").toArray().map((row) => row.name));
    expect(tables).toEqual(["collection_gap", "events", "external_total", "funnel_cohort", "maintenance", "page_pending", "query_log", "retention_cohort", "rollup_hourly", "widget_check", "widget_host"]);
  });
  it("counts a repeated event once, also when both arrive at the same time", async () => {
    await Promise.all(Array.from({ length: 20 }, () => site("repeat").accept([served("p1")])));
    expect(await count("repeat", "SELECT total AS n FROM rollup_hourly WHERE metric = 'page_views' AND dimension = 'all'")).toBe(1);
  });
  it("keeps neither the event nor a count when one of them fails", async () => {
    const broken = { ...served("p1"), id: "x:s", at: null as never };
    await expect(runInDurableObject(site("atomic"), (object) => { object.store([served("p1"), broken]); })).rejects.toThrow();
    expect(await count("atomic", "SELECT (SELECT count(*) FROM events) + (SELECT count(*) FROM rollup_hourly) AS n")).toBe(0);
  });
  it("wakes by itself to judge silent page views", async () => {
    await site("alarm").accept([served("p1", Date.now() - 31 * 60_000)]);
    expect(await runDurableObjectAlarm(site("alarm"))).toBe(true);
    expect(await count("alarm", "SELECT count(*) AS n FROM events WHERE name = 'page_classified'")).toBe(1);
    expect(await runInDurableObject(site("alarm"), (_, state) => state.storage.getAlarm())).toBeGreaterThan(Date.now());
  });
  it("forgets events after 90 days but keeps their counts", async () => {
    await site("old").accept([served("p1", Date.now() - 92 * 86_400_000)]);
    await runDurableObjectAlarm(site("old"));
    expect(await count("old", "SELECT count(*) AS n FROM events WHERE name = 'page_served'")).toBe(0);
    expect(await count("old", "SELECT total AS n FROM rollup_hourly WHERE metric = 'page_views' AND dimension = 'all'")).toBe(1);
  });
  it("refuses to rebuild without an archive, and leaves the counts alone", async () => {
    await site("rebuild").accept([served("p1")]);
    await expect(runInDurableObject(site("rebuild"), (object) => object.rebuild())).rejects.toThrow(/archive/);
    expect(await count("rebuild", "SELECT total AS n FROM rollup_hourly WHERE metric = 'page_views' AND dimension = 'all'")).toBe(1);
  });
});
