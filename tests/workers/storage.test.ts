import { env, runInDurableObject } from "cloudflare:test";
import { expect, it } from "vitest";
import ddl from "../../contracts/storage/site-object.sql?raw";
import type { StorageHarness } from "./harness.ts";

const inStorage = <T>(name: string, use: (sql: SqlStorage, storage: DurableObjectStorage) => T) =>
  runInDurableObject((env as { STORAGE: DurableObjectNamespace<StorageHarness> }).STORAGE.getByName(name), (_, state) => {
    state.storage.sql.exec(ddl);
    return use(state.storage.sql, state.storage);
  });

it("creates every table of the storage contract", async () => {
  const tables = await inStorage("tables", (sql) => sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite%' ORDER BY name").toArray().map((row) => row.name));
  expect(tables).toEqual(["events", "funnel_cohort", "page_pending", "retention_cohort", "rollup_hourly", "widget_host"]);
});

it("lets a repeated event ID be ignored without an error", async () => {
  const insert = "INSERT INTO events (id, name, at, body) VALUES ('p1:0', 'page_confirmed', '2026-12-14T10:00:00Z', '{}') ON CONFLICT (id) DO NOTHING";
  const written = await inStorage("repeat", (sql) => [1, 2].map(() => sql.exec(insert).rowsWritten > 0));
  expect(written).toEqual([true, false]);
});

it("undoes the event when its counts fail", async () => {
  const left = await inStorage("atomic", (sql, storage) => {
    expect(() => storage.transactionSync(() => {
      sql.exec("INSERT INTO events (id, name, at, body) VALUES ('p2:0', 'page_confirmed', '2026-12-14T10:00:00Z', '{}')");
      sql.exec("INSERT INTO rollup_hourly (hour, metric, dimension, value, total) VALUES ('2026-12-14T10', 'visits', 'all', '', NULL)");
    })).toThrow();
    return sql.exec("SELECT count(*) AS n FROM events").one().n;
  });
  expect(left).toBe(0);
});
