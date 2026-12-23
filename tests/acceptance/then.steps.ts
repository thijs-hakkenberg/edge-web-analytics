import assert from "node:assert/strict";
import { Then } from "@cucumber/cucumber";
import type { Confidence } from "../../src/collection/index.ts";
import type { MetricDefinition } from "../../src/reporting/index.ts";
import { schema } from "../contracts.ts";
import type { Scenario } from "./world.ts";

const SPLIT = ["funnel_step", "cohort_entered", "returned", "experiment_exposed"];
const steps = async (s: Scenario, funnel: string, step: string, entryWeek?: string, dimension = "all", value?: string) =>
  (await s.engine.counts())
    .filter((c) => c.funnel === funnel && c.step === step && c.dimension === dimension && (!entryWeek || c.entryWeek === entryWeek) && (!value || c.value === value))
    .reduce((sum, c) => sum + c.total, 0);
const row = (s: Scenario, value: string) => {
  // Text from visitors appears only under "untrusted"; rows point to it (ADR 019).
  const shown = (text: string) => { const [, list, index] = /^untrusted\.(hosts|paths)\[(\d+)\]$/.exec(text) ?? []; return list ? s.answer.untrusted[list as "hosts" | "paths"]![Number(index)] : text; };
  const found = s.answer.rows?.find((r) => Object.values(r.dimensions).some((text) => shown(text) === value));
  assert.ok(found, `no row for ${value}`);
  return found;
};

// Metrics
Then("the metric {string} is {int}", async function (this: Scenario, id: string, expected: number) { assert.equal(await this.engine.metric(id), expected); });
Then("the metric {string} on {string} is {int}", async function (this: Scenario, id: string, on: string, expected: number) { assert.equal(await this.engine.metric(id, { on }), expected); });
Then("the metric {string} with confidence {string} is {int}", async function (this: Scenario, id: string, confidence: Confidence, expected: number) { assert.equal(await this.engine.metric(id, { confidence }), expected); });
Then("the metric {string} for {string} {string} is {int}", async function (this: Scenario, id: string, dimension: string, value: string, expected: number) { assert.equal(await this.engine.metric(id, { by: { [dimension]: value } }), expected); });

// Pages, reports and the cookie
Then("the page is the origin's, with nothing but the engine's own additions", async function (this: Scenario) {
  const page = this.it.pages().at(-1)!;
  assert.equal(page.status, 200);
  const original = await this.engine.originPage("/"), withoutAdditions = page.body
    .replace(/<meta name="page-view"[^>]*><link rel="stylesheet" media="print"[^>]*><script src="\/_a\/script\.js" async><\/script>/, "").replace(` data-ewa-variant="${page.variant}"`, "");
  // Of the experiment's two versions, the page keeps the one it shows.
  assert.equal(withoutAdditions, original.replace(new RegExp(`<p data-ewa-only="[^${page.variant}]">[^<]*</p>`), ""));
});
Then("the page arrives without waiting for collection", function (this: Scenario) { assert.ok(this.it.pages().at(-1)!.millisecondsWaited < 1000); });
Then("the two pages carry different tokens", function (this: Scenario) {
  const tokens = this.it.pages().map((page) => /<meta name="page-view" content="([^"]+)"/.exec(page.body)?.[1]);
  assert.equal(tokens.length, 2);
  assert.ok(tokens[0] && tokens[1]);
  assert.notEqual(tokens[0], tokens[1]);
});
Then("the page tells browsers not to store it", function (this: Scenario) { assert.match(this.it.pages().at(-1)!.headers.get("cache-control") ?? "", /no-store/); });
Then("the served and confirmed events share one page view ID", async function (this: Scenario) {
  const events = await this.engine.events();
  const id = (name: string) => events.find((e) => e.name === name)?.pageViewId;
  assert.ok(id("page_served"));
  assert.equal(id("page_served"), id("page_confirmed"));
});
Then("the report is refused", function (this: Scenario) { assert.equal(this.it.reports().at(-1)!.accepted, false); });
Then("later reports are refused", function (this: Scenario) {
  const reports = this.it.reports();
  assert.equal(reports[0]!.accepted, true);
  assert.equal(reports.at(-1)!.accepted, false);
});
Then("the page itself sets no cookie", function (this: Scenario) { assert.equal(this.it.pages().at(-1)!.headers.get("set-cookie"), null); });
Then("the report's cookie is Secure, HttpOnly, SameSite=Lax and lasts 13 weeks", function (this: Scenario) {
  const cookie = this.it.reports().at(-1)!.setCookie ?? "";
  for (const part of [/^vs=/, /; ?Secure/i, /; ?HttpOnly/i, /; ?SameSite=Lax/i, new RegExp(`; ?Max-Age=${13 * 7 * 86400}`, "i")]) assert.match(cookie, part);
});
Then("no cookie is set", async function (this: Scenario) {
  assert.equal(this.lastResponse?.headers.get("set-cookie") ?? null, null);
  for (const client of this.clients) assert.equal(await client.cookie(), null);
});
Then("its cookie is gone", async function (this: Scenario) { assert.equal(await this.it.cookie(), null); });
Then("it saw variant {string}", function (this: Scenario, variant: string) { assert.deepEqual([...new Set(this.it.pages().map((p) => p.variant))], [variant]); });

// What is stored
Then("nothing stored contains {string}", async function (this: Scenario, text: string) { assert.ok(!(await this.engine.storedText()).includes(text)); });
Then("a stored event has the path {string} and the source {string}", async function (this: Scenario, path: string, source: string) { assert.ok((await this.engine.events()).some((e) => e.path === path && e.source === source)); });
Then("no stored event links the two page views", async function (this: Scenario) {
  const events = await this.engine.events();
  const ids = [...new Set(events.map((e) => e.pageViewId).filter((id) => id !== undefined))];
  assert.ok(ids.length >= 2, "the scenario needs two page views");
  for (const event of events) assert.ok(ids.filter((id) => JSON.stringify(event).includes(id)).length <= 1);
  for (const event of events.filter((e) => SPLIT.includes(e.name))) assert.equal(event.pageViewId, undefined);
});
Then("no stored event contains the whole cookie", async function (this: Scenario) {
  const cookie = await this.it.cookie();
  assert.ok(cookie);
  assert.ok(!(await this.engine.storedText()).includes(cookie));
});
const oneAttribute = async (s: Scenario, source: "stored" | "archived") => {
  const split = (await s.engine.events(source)).filter((e) => SPLIT.includes(e.name));
  assert.ok(split.length);
  const pairs = new Set((s.engine.config.cohortPairs ?? []).map((pair) => pair.join("+")));
  for (const { cohort } of split) assert.ok(cohort && (!cohort.dimension.includes("+") || pairs.has(cohort.dimension)));
};
Then("no stored event holds more than one cohort attribute", function (this: Scenario) { return oneAttribute(this, "stored"); });
Then("no archived event holds more than one cohort attribute", function (this: Scenario) { return oneAttribute(this, "archived"); });
Then("funnel events have a time rounded to the hour and no page view ID", async function (this: Scenario) {
  const funnel = (await this.engine.events()).filter((e) => e.name === "funnel_step");
  assert.ok(funnel.length);
  for (const event of funnel) {
    assert.match(event.at, /T\d{2}:00:00/);
    assert.equal(event.pageViewId, undefined);
  }
});
Then("the rebuilt counts equal the originals", async function (this: Scenario) { assert.deepEqual(await this.engine.counts(), this.before); });

// Funnels, retention and experiments
Then("the funnel {string} counts {int} at {string}", async function (this: Scenario, funnel: string, expected: number, step: string) { assert.equal(await steps(this, funnel, step), expected); });
Then("the funnel {string} counts {int} at {string} for entry week {string}", async function (this: Scenario, funnel: string, expected: number, step: string, week: string) { assert.equal(await steps(this, funnel, step, week), expected); });
Then("the funnel {string} counts {int} at {string} for entry week {string} and {string} {string}", async function (this: Scenario, funnel: string, expected: number, step: string, week: string, dimension: string, value: string) { assert.equal(await steps(this, funnel, step, week, dimension, value), expected); });
Then("the funnel {string} converts {int} of {int} for {string} {string}", async function (this: Scenario, funnel: string, converted: number, entered: number, dimension: string, value: string) {
  assert.equal(await steps(this, funnel, "copy_command", undefined, dimension, value), converted);
  assert.equal((await this.engine.events()).filter((e) => e.name === "cohort_entered" && e.cohort?.dimension === dimension && e.cohort.value === value).length, entered);
});
Then("version {int} and version {int} of the funnel {string} are reported apart", async function (this: Scenario, first: number, second: number, funnel: string) {
  const versions = new Set((await this.engine.counts()).filter((c) => c.funnel === funnel).map((c) => c.version));
  assert.deepEqual([...versions].sort(), [first, second]);
});
Then("the deployment is refused and names the event", function (this: Scenario) {
  assert.equal(this.deployment!.accepted, false);
  assert.match(this.deployment!.message, /undeclared_event/);
});
Then("the entry week {string} has {int} return(s) after {int} weeks", async function (this: Scenario, week: string, expected: number, weeks: number) {
  const returns = (await this.engine.events()).filter((e) => e.name === "returned" && e.cohort?.entryWeek === week && e.cohort.dimension === "all" && e.data?.weeks_since === weeks);
  assert.equal(returns.length, expected);
});
Then("the experiment counts {int} conversion(s) for variant {string}", async function (this: Scenario, expected: number, variant: string) { assert.equal(await steps(this, "adopt", "copy_command", undefined, "variant", variant), expected); });
Then("no exposure is counted", async function (this: Scenario) { assert.ok(!(await this.engine.events()).some((e) => e.name === "experiment_exposed")); });

// Installs, hosts and funding
const unlinked = async (s: Scenario, funnel: string, step: string) => {
  const asked = await s.engine.ask({ tool: "get_funnel", arguments: { funnel, entryWeeks: { from: "2026-W37", to: "2026-W51" } } });
  s.asked.push(asked);
  assert.equal(row(s, step).linked, false);
  assert.ok(s.answer.warnings.includes("unlinked_steps"));
};
Then("the funnel {string} marks {string} as not linked", function (this: Scenario, funnel: string, step: string) { return unlinked(this, funnel, step); });
Then("the step {string} is marked as not linked", function (this: Scenario, step: string) { assert.equal(row(this, step).linked, false); });
Then("the step {string} has the confidence {string}", function (this: Scenario, step: string, confidence: string) { assert.equal(row(this, step).dimensions.confidence, confidence); });
Then("the download is redirected to the fixed release address", function (this: Scenario) {
  assert.equal(this.lastResponse!.status, 302);
  assert.ok(this.lastResponse!.headers.get("location")!.startsWith(`${this.engine.config.install!.releaseBase}/`));
});
Then("the download is refused", function (this: Scenario) {
  assert.ok([400, 404].includes(this.lastResponse!.status));
  assert.equal(this.lastResponse!.headers.get("location"), null);
});
Then("it is redirected to the configured fundraiser", function (this: Scenario) { assert.equal(this.lastResponse!.headers.get("location"), this.engine.config.redirects!["/go/fundraiser"]!.to); });
Then("{string} is displayed but not verified", function (this: Scenario, host: string) { assert.equal(row(this, host).dimensions.verification, "displayed"); });
Then("{string} is displayed and verified", function (this: Scenario, host: string) { assert.equal(row(this, host).dimensions.verification, "verified"); });
Then("{string} is not listed", function (this: Scenario, host: string) { assert.ok(!JSON.stringify(this.answer).includes(host)); });
Then("no check was sent to {string}", async function (this: Scenario, host: string) { assert.equal((await this.engine.checksSentTo(host)).length, 0); });
Then("one check was sent to {string}", async function (this: Scenario, host: string) { assert.equal((await this.engine.checksSentTo(host)).length, 1); });
Then("the redirect was not followed", async function (this: Scenario) { for (const check of await this.engine.checksSentTo(this.site!.host)) assert.equal(check.followedRedirect, false); });

// Answers
Then("both answers are equal", function (this: Scenario) {
  const [mcp, http] = this.asked;
  assert.ok(mcp?.ok && http?.ok);
  assert.deepEqual(mcp.answer, http.answer);
});
Then("every answer matches the answer contract", function (this: Scenario) {
  const validate = schema("answer");
  for (const asked of this.asked) {
    assert.ok(asked.ok);
    assert.ok(validate(asked.answer), JSON.stringify(validate.errors));
  }
});
Then("every answer has its definition, period, freshness and confidence", function (this: Scenario) {
  for (const asked of this.asked) {
    assert.ok(asked.ok && asked.answer.definition && asked.answer.period.from && asked.answer.fresh_as_of && asked.answer.confidence);
  }
});
Then("every metric has a definition, a unit and its breakdowns", function (this: Scenario) {
  assert.ok(this.answers.length);
  for (const metric of this.answers as MetricDefinition[]) assert.ok(metric.definition && metric.unit && metric.breakdowns);
});
Then("every tool is marked read-only", function (this: Scenario) {
  assert.equal(this.answers.length, 8);
  for (const tool of this.answers as { readOnly: boolean }[]) assert.equal(tool.readOnly, true);
});
Then("the answer is an error that names what is allowed", function (this: Scenario) {
  const asked = this.asked.at(-1)!;
  assert.ok(!asked.ok && asked.status === 400);
  assert.match(asked.message, /allowed/i);
});
Then("access is denied", function (this: Scenario) {
  const asked = this.asked.at(-1)!;
  assert.ok(!asked.ok && asked.status === 401);
});
Then("{string} appears only under {string}", function (this: Scenario, text: string, field: "untrusted") {
  const { [field]: marked, ...rest } = this.answer;
  assert.ok(JSON.stringify(marked).includes(text));
  assert.ok(!JSON.stringify(rest).includes(text));
});
Then("the query log names the agent, the tool and the time", async function (this: Scenario) {
  const entry = (await this.engine.queryLog()).at(-1);
  assert.ok(entry?.agent && entry.at);
  assert.equal(entry.tool, "query_metric");
});
Then("the row for {string} is suppressed", function (this: Scenario, value: string) { assert.equal(row(this, value).value, null); });
Then("the answer warns {string}", function (this: Scenario, warning: string) { assert.ok((this.answer.warnings as string[]).includes(warning)); });
Then("the answer states the share of confirmed page views", function (this: Scenario) { assert.equal(typeof row(this, "share_confirmed").value, "number"); });
Then("the answer has the confidence {string}", function (this: Scenario, confidence: string) { assert.equal(this.answer.confidence, confidence); });
Then("only the data differs", function (this: Scenario) {
  const [first, second] = this.answers as { layout: unknown; data: unknown }[];
  assert.deepEqual(first!.layout, second!.layout);
  assert.notDeepEqual(first!.data, second!.data);
});

// Telemetry
Then("there are traces for {string}, {string} and {string}", async function (this: Scenario, first: string, second: string, third: string) {
  const spans = (await this.engine.spans()).map((span) => span.name);
  for (const name of [first, second, third]) assert.ok(spans.some((span) => span.startsWith(name)), name);
});
Then("no trace contains the browser's address or cookie", async function (this: Scenario) {
  const cookie = await this.it.cookie();
  for (const { attributes } of await this.engine.spans()) {
    assert.doesNotMatch(attributes, /\b\d{1,3}(\.\d{1,3}){3}\b/);
    if (cookie) assert.ok(!attributes.includes(cookie));
  }
});
