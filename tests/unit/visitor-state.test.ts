import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import example from "../../examples/analytics.config.ts";
import type { AnalyticsConfig } from "../../src/configuration.ts";
import { DAY, weekOf } from "../../src/kernel/index.ts";
import { advance, type Change, formatVisitor, readVisitor, refuses, regionOf, type Visitor, type VisitorRules } from "../../src/visitor-state/index.ts";
import { schema } from "../contracts.ts";

const rules = example as unknown as AnalyticsConfig as VisitorRules;
const at = (day: string) => Date.parse(`${day}T12:00:00Z`);
const view = (day: string, more = {}) => ({ at: at(day), on: "page_confirmed", path: "/", source: "hn", visit: true, country: "NL", ...more });
const go = (visitor: Visitor | null, signal: Parameters<typeof advance>[1]) => advance(visitor, signal, rules)!;
const first = (day = "2026-12-14", more = {}) => go(null, view(day, more)).visitor;
const reached = (change: Change) => change.steps.map(({ funnel, step }) => `${funnel}.${step}`);
const cookie = (value: string) => readVisitor(`a=b; vs=${value}`, rules);

describe("a browser's first page view", () => {
  const change = go(null, view("2026-12-14"));
  it("is new in every period and enters each funnel", () => {
    expect(change.flags).toEqual({ newDay: true, newWeek: true, newMonth: true });
    expect(reached(change)).toEqual(["adopt.visit", "host.visit", "fund.visit"]);
  });
  it("gives it attributes one at a time, and every one but the variant is an entry", () => {
    expect(change.attributes.map(({ dimension, value }) => `${dimension}=${value}`)).toEqual(["all=all", "source=hn", "landing=home", "region=home", "engagement=1", "flag:read_security=no", "source+engagement=hn+1"]);
    expect(change.entered).toEqual(change.attributes);
  });
});

describe("a later page view", () => {
  it("is not new on the same day, new this day but not this week the day after", () => {
    expect(go(first(), view("2026-12-14")).flags).toEqual({ newDay: false, newWeek: false, newMonth: false });
    expect(go(first(), view("2026-12-15")).flags).toEqual({ newDay: true, newWeek: false, newMonth: false });
  });
  it("counts a week that spans two months once per month", () => expect(go(first("2026-11-30"), view("2026-12-01")).flags).toEqual({ newDay: true, newWeek: false, newMonth: true }));
  it("tells how many weeks after entry the browser returned, once per week", () => {
    const back = go(first("2026-12-01"), view("2026-12-15"));
    expect(back.returnedAfter).toBe(2);
    expect(go(back.visitor, view("2026-12-16")).returnedAfter).toBeUndefined();
  });
  it("starts a new cohort after 13 weeks but knows the browser was here", () => {
    const old = { ...first("2026-09-07"), lastSeen: "2026-12-14" };
    const change = go(old, view("2026-12-14", { source: "github" }));
    expect(change.visitor).toMatchObject({ entryWeek: "2026-W51", source: "github", visits: 1 });
    expect(change.flags!.newDay).toBe(false);
    expect(reached(change)).toContain("adopt.visit");
  });
  it("is still the same cohort in the thirteenth week", () => expect(go({ ...first("2026-09-14"), lastSeen: "2026-12-01" }, view("2026-12-14")).visitor.entryWeek).toBe("2026-W38"));
});

describe("steps", () => {
  const copied = { ...view("2026-12-14"), on: "custom", key: "copy_install" };
  it("fill in what was skipped, and count once", () => {
    const change = go(first(), copied);
    expect(reached(change)).toEqual(["adopt.install_section", "adopt.copy_command"]);
    expect(go(change.visitor, copied).steps).toEqual([]);
  });
  it("never fill in an optional one, which counts on its own even afterwards", () => {
    const clicked = go(first(), { ...view("2026-12-14"), on: "fundraiser_clicked" });
    expect(reached(clicked)).toEqual(["fund.campaign_page", "fund.fundraiser_click"]);
    const pledged = go(clicked.visitor, { ...view("2026-12-14"), on: "pledge_made" });
    expect(reached(pledged)).toEqual(["fund.pledge"]);
    expect(go(pledged.visitor, { ...view("2026-12-14"), on: "pledge_made" }).steps).toEqual([]);
  });
  it("need a browser that has state", () => expect(advance(null, copied, rules)).toBeNull());
  it("enter a bucket when an attribute changes, and only that one", () => {
    const second = go(first(), view("2026-12-15"));
    expect(second.entered.map(({ dimension, value }) => `${dimension}=${value}`)).toEqual(["engagement=2-3", "source+engagement=hn+2-3"]);
    expect(go(second.visitor, view("2026-12-15", { path: "/security", visit: false })).entered.map((a) => a.dimension)).toEqual(["flag:read_security"]);
  });
});

describe("an experiment", () => {
  it("exposes once, keeps the variant, and lets go after its end", () => {
    const shown = go(null, view("2026-12-14", { variant: "b" }));
    expect(shown.exposedTo).toBe("b");
    const again = go(shown.visitor, view("2026-12-15", { variant: "a" }));
    expect(again.exposedTo).toBeUndefined();
    expect(again.visitor.variant).toBe("b");
    expect(go({ ...shown.visitor, entryWeek: "2027-W08", lastSeen: "2027-02-25" }, view("2027-03-02", { variant: "a" })).visitor.variant).toBeNull();
  });
});

describe("the cookie", () => {
  it("survives writing and reading, fits its contract and stays small", () => {
    const { visitor } = go(first("2026-12-14", { variant: "b" }), { ...view("2026-12-14"), on: "custom", key: "copy_install" });
    const text = formatVisitor(visitor, rules);
    expect(text).toBe("1.20261214.2026W51.hn.a3h1f1.home.e1.s0p0.xb");
    expect(schema("visitor-state")(text)).toBe(true);
    expect(cookie(text)).toEqual({ ...visitor, flags: { s: false, p: false }, progress: { a: 3, h: 1, f: 1 } });
  });
  it.each(["", "1", "1.<script>.99", "2.20261214.2026W51.hn.a3.home.e1.", "1.20261399.2026W51.hn.a3.home.e1.", "1.20261214.2026W99.hn.a3.home.e1.", `1.20261214.2026W51.${"x".repeat(200)}.a3.home.e1.`])("reads %j as absent", (value) => expect(cookie(value)).toBeNull());
  it("drops what the configuration doesn't know", () => {
    expect(cookie("1.20261214.2026W51.evil.a9z3.nowhere.e4.q1.xz")).toMatchObject({ source: "other", landing: "other", progress: { a: 5, h: 0, f: 0 }, flags: { s: false, p: false }, variant: null });
    expect(cookie("1.20261214.2026W51.hn.a1.constructor.e4.")).toMatchObject({ landing: "other" });
  });
  it.each([[{ "sec-gpc": "1" }, true], [{ cookie: "vs_off=1" }, true], [{ cookie: "x_vs_off=1" }, false], [{}, false]])("refusal in %j: %s", (headers, result) => expect(refuses(new Headers(headers as Record<string, string>))).toBe(result));
});

describe("over any history of visits", () => {
  const history = fc.array(fc.record({
    gap: fc.integer({ min: 0, max: 40 }), what: fc.constantFrom("view", "copy_install", "install_seen", "copy_snippet", "click", "pledge"), path: fc.constantFrom("/", "/widget", "/support", "/security"), visit: fc.boolean(),
  }), { maxLength: 60 });
  it("no step counts twice within a cohort, and uniques nest", () => fc.assert(fc.property(history, (moves) => {
    let visitor: Visitor | null = null, now = at("2026-01-05");
    const seen = new Set<string>(), days = new Map<string, number>(), weeks = new Map<string, number>();
    let entries = 0;
    for (const { gap, what, path, visit } of moves) {
      now += gap * DAY;
      const on = what === "view" ? "page_confirmed" : what === "click" ? "fundraiser_clicked" : what === "pledge" ? "pledge_made" : "custom";
      const change = advance(visitor, { at: now, on, key: on === "custom" ? what : undefined, path, source: "hn", visit, country: "NL" }, rules);
      if (!change) continue;
      if (change.entered.some(({ dimension }) => dimension === "all")) entries += 1;
      for (const step of reached(change)) { const id = `${entries}:${step}`; expect(seen.has(id), id).toBe(false); seen.add(id); }
      const week = weekOf(now);
      if (change.flags?.newDay) days.set(week, (days.get(week) ?? 0) + 1);
      if (change.flags?.newWeek) weeks.set(week, (weeks.get(week) ?? 0) + 1);
      // What the server keeps is what the cookie says, so it must survive the trip.
      visitor = cookie(formatVisitor(change.visitor, rules));
      expect(visitor).not.toBeNull();
    }
    for (const [week, count] of weeks) { expect(count).toBe(1); expect(days.get(week)).toBeGreaterThanOrEqual(1); }
  }), { numRuns: 300 }));
});

it.each([["NL", "home"], ["DE", "eu"], ["US", "world"], [undefined, "world"]])("%s is %s", (country, region) => expect(regionOf(country, "NL")).toBe(region));
