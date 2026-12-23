import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { FunnelDefinition } from "../../src/funnel-measurement/index.ts";
import config from "../../examples/analytics.config.ts";
import { read, ROOT, schema, schemaNames } from "../contracts.ts";

const examples = (kind: "valid" | "invalid") => readdirSync(join(ROOT, "contracts/examples", kind)).map((file) => [file, JSON.parse(read("contracts/examples", kind, file))] as const);
const json = (...path: string[]) => JSON.parse(read(...path));

describe("contracts", () => {
  it.each(schemaNames())("%s compiles", (name) => expect(schema(name)).toBeTypeOf("function"));
  it.each(examples("valid"))("accepts %s", (_, { schema: name, value }) => {
    const validate = schema(name);
    validate(value);
    expect(validate.errors ?? []).toEqual([]);
  });
  it.each(examples("invalid"))("refuses %s", (_, { schema: name, value }) => expect(schema(name)(value)).toBe(false));
  it("has an accepted example of every message", () => {
    const covered = new Set(examples("valid").map(([, example]) => example.schema));
    // These two have a real document instead of an example.
    for (const name of schemaNames().filter((n) => !["analytics-config", "metric-catalogue"].includes(n))) expect(covered).toContain(name);
  });
});

describe("metric catalogue", () => {
  const catalogue = json("contracts/output/metric-catalogue.json");
  it("matches its contract and has unique IDs", () => {
    expect(schema("metric-catalogue")(catalogue)).toBe(true);
    const ids = catalogue.metrics.map((m: { id: string }) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("defines every metric the scenarios name", () => {
    const ids = new Set(catalogue.metrics.map((m: { id: string }) => m.id));
    const features = readdirSync(join(ROOT, "features"), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".feature")).map((f) => read("features", f)).join("\n");
    for (const [, id] of features.matchAll(/the metric "([^"]+)"/g)) expect(ids).toContain(id);
  });
});

describe("reference configuration", () => {
  const validate = schema("analytics-config");
  it("matches its contract", () => {
    validate(config);
    expect(validate.errors ?? []).toEqual([]);
  });
  it("uses each custom event it declares, and declares each it uses", () => {
    const declared = config.customEvents.map((event) => event.key).sort();
    const used = Object.values<FunnelDefinition>(config.funnels).flatMap((f) => f.steps).filter((s) => s.on === "custom").map((s) => s.key).sort();
    expect(used).toEqual(declared);
  });
  it("gives each funnel its own letter", () => {
    const codes = Object.values(config.funnels).map((f) => f.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
  it.each([
    ["an insecure redirect target", { redirects: { "/go/x": { to: "http://example.org", event: "fundraiser_clicked" } } }],
    ["an unknown setting", { trackers: true }],
    ["a funnel with one step", { funnels: { x: { code: "x", version: 1, steps: [{ id: "visit", on: "page_confirmed" }] } } }],
    ["three attributes combined", { cohortPairs: [["source", "engagement", "region"]] }],
  ])("refuses %s", (_, change) => expect(validate({ ...config, ...change })).toBe(false));
});
