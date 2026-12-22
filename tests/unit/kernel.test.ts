import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DAY, dayOf, isDay, matches, seal, startOfWeek, unseal, weekOf, weeksBetween } from "../../src/kernel/index.ts";

const at = (day: string) => Date.parse(`${day}T12:00:00Z`);

describe("calendar", () => {
  it.each([
    ["2026-12-28", "2026-W53"], ["2026-12-31", "2026-W53"], ["2027-01-01", "2026-W53"], ["2027-01-03", "2026-W53"], ["2027-01-04", "2027-W01"],
    ["2024-12-30", "2025-W01"], ["2023-01-01", "2022-W52"], ["2026-12-14", "2026-W51"], ["2026-12-20", "2026-W51"],
  ])("%s is in %s", (day, week) => expect(weekOf(at(day))).toBe(week));
  it("agrees with itself on every day of 40 years", () => {
    for (let ms = at("2010-01-01"); ms < at("2050-01-01"); ms += DAY) {
      const start = startOfWeek(weekOf(ms));
      expect(new Date(start).getUTCDay()).toBe(1);
      expect(Math.floor((ms - start) / DAY)).toBeLessThan(7);
    }
  });
  it("counts weeks across a year", () => expect(weeksBetween("2026-W51", "2027-W02")).toBe(4));
  it.each(["2026-W54", "2027-W53", "2026-W00", "nonsense"])("knows that %s is no week", (week) => expect(startOfWeek(week)).toBeNaN());
  it.each(["2026-02-30", "2026-13-01", "26-1-1"])("knows that %s is no day", (day) => expect(isDay(day)).toBe(false));
  it("keeps days in UTC", () => expect(dayOf(Date.parse("2026-12-14T23:59:59Z"))).toBe("2026-12-14"));
});

describe("paths", () => {
  it.each([["/docs/*", "/docs/a/b", true], ["/docs/*", "/docs", true], ["/docs/*", "/docsearch", false], ["/widget", "/widget/", true], ["/", "/a", false], ["/", "/", true]])("%s and %s: %s", (pattern, path, result) => expect(matches(pattern, path)).toBe(result));
});

describe("sealed values", () => {
  const key = "a".repeat(32);
  it("come back whole", () => fc.assert(fc.asyncProperty(fc.jsonValue(), async (value) => {
    expect(await unseal(key, await seal(key, value))).toEqual(JSON.parse(JSON.stringify(value)));
  }), { numRuns: 50 }));
  it("are refused after any change of one character", async () => {
    const sealed = await seal(key, ["p1", 1]);
    for (let n = 0; n < sealed.length - 1; n++) {
      const other = sealed[n] === "A" ? "B" : "A";
      expect(await unseal(key, sealed.slice(0, n) + other + sealed.slice(n + 1)), `character ${n}`).toBeUndefined();
    }
  });
  it("are refused under another key, and a short key is refused at once", async () => {
    expect(await unseal("b".repeat(32), await seal(key, 1))).toBeUndefined();
    await expect(seal("short", 1)).rejects.toThrow(/32/);
  });
});
