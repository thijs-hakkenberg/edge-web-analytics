import { describe, expect, it } from "vitest";
import example from "../../examples/analytics.config.ts";
import { type AnalyticsConfig, ConfigurationError, defineAnalytics, problemsIn } from "../../src/configuration.ts";

const config = example as unknown as AnalyticsConfig;
const changed = (change: (c: AnalyticsConfig) => void) => { const copy = structuredClone(config); change(copy); return problemsIn(copy).join("\n"); };

describe("a configuration", () => {
  it("that is sound has no problems", () => expect(problemsIn(config)).toEqual([]));
  it.each<[string, (c: AnalyticsConfig) => void, RegExp]>([
    ["an undeclared event", (c) => { c.funnels.adopt!.steps[1]!.key = "nope"; }, /"nope", which customEvents doesn't declare/],
    ["two funnels with one letter", (c) => { c.funnels.host!.code = "a"; }, /Letters of funnels must differ/],
    ["an optional step without a flag", (c) => { c.flags = c.flags!.slice(0, 1); }, /needs a flag/],
    ["a step outside the browser that claims to be linked", (c) => { delete c.funnels.adopt!.steps[4]!.linked; }, /needs linked: false/],
    ["a goal that doesn't exist", (c) => { c.experiment!.goal = "adopt.nope"; }, /experiment.goal/],
    ["a goal outside the browser", (c) => { c.experiment!.goal = "adopt.script_ran"; }, /experiment.goal/],
    ["a cohort of an unknown flag", (c) => { c.cohorts.push("flag:nope"); }, /no such flag/],
    ["a pair of undeclared cohorts", (c) => { c.cohorts = ["source"]; delete c.experiment; }, /cohortPairs uses "engagement"/],
    ["a redirect that no funnel counts", (c) => { delete c.funnels.fund; }, /fundraiser_clicked/],
    ["a broken expression", (c) => { c.install!.countedFiles = "("; }, /regular expression/],
    ["a reserved source", (c) => { c.sources.push("direct"); }, /sources can't contain/],
    ["an insecure target", (c) => { c.redirects!["/go/fundraiser"]!.to = "http://example.net"; }, /redirects/],
    ["an unknown setting", (c) => { (c as unknown as Record<string, unknown>).trackers = true; }, /"trackers"/],
  ])("with %s is refused, and says why", (_, change, message) => expect(changed(change)).toMatch(message));
  it("that is refused lists every problem at once", () => {
    const copy = structuredClone(config); copy.sources.push("other"); copy.funnels.host!.code = "a";
    expect(() => defineAnalytics(copy)).toThrow(ConfigurationError);
    expect(() => defineAnalytics(copy)).toThrow(/2 problems/);
  });
});
