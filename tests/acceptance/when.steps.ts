import { When } from "@cucumber/cucumber";
import type { AskOptions, ToolCall } from "./engine.ts";
import type { Scenario } from "./world.ts";

const LAST_WEEK = { from: "2026-12-14", to: "2026-12-20" }, WEEK_BEFORE = { from: "2026-12-07", to: "2026-12-13" };
const WEEKS = { from: "2026-W37", to: "2026-W51" };
const metric = (id: string, by?: string[]): ToolCall => ({ tool: "query_metric", arguments: { metric: id, period: LAST_WEEK, ...(by && { by }) } });
const times = async (count: number, action: () => Promise<unknown>) => { for (let n = 0; n < count; n++) await action(); };
const ask = async (scenario: Scenario, call: ToolCall, options?: AskOptions) => { scenario.asked.push(await scenario.engine.ask(call, options)); };

When("it opens {string}", async function (this: Scenario, path: string) { await this.it.open(path); });
When("it opens {string} {int} times", function (this: Scenario, path: string, count: number) { return times(count, () => this.it.open(path)); });
When("it opens {string} on {string}", async function (this: Scenario, path: string, date: string) { await this.at(date); await this.it.open(path); });
When("it opens {string} {int} times on {string}", async function (this: Scenario, path: string, count: number, date: string) { await this.at(date); await times(count, () => this.it.open(path)); });
When("it opens {string} from {string}", async function (this: Scenario, path: string, referrerHost: string) { await this.it.open(path, { referrerHost }); });
When("it opens {string} from {string} on {string}", async function (this: Scenario, path: string, referrerHost: string, date: string) { await this.at(date); await this.it.open(path, { referrerHost }); });

When("it reports {string}", async function (this: Scenario, key: string) { await this.it.report(key); });
When("it reports {string} on {string}", async function (this: Scenario, key: string, date: string) { await this.at(date); await this.it.open("/"); await this.it.report(key); });
When("one of them reports {string}", async function (this: Scenario, key: string) { await this.clients[0]!.report(key); });
When("its last report arrives again", async function (this: Scenario) { await this.it.repeatLastReport(); });
When(/^it sends a report with (a forged token|an expired token|no token|an undeclared event|an undeclared field)$/, async function (this: Scenario, fault: string) { await this.it.reportWith(fault); });
When("it sends more reports than one page view can need", async function (this: Scenario) { await this.it.open("/"); await this.it.floodReports(); });
When("it opts out", function (this: Scenario) { return this.it.optOut(); });
When("{int} minutes pass", function (this: Scenario, minutes: number) { return this.engine.passMinutes(minutes); });

When("the funnel {string} gets a new version", async function (this: Scenario, id: string) {
  const config = structuredClone(this.engine.config);
  config.funnels[id]!.version += 1;
  this.deployment = await this.engine.deploy(config);
});
When("it is deployed", async function (this: Scenario) { this.deployment = await this.engine.deploy(this.before); });

When("the events are archived", function (this: Scenario) { return this.engine.archive(); });
When("the events are archived and every count is rebuilt from the archive", async function (this: Scenario) {
  this.before = await this.engine.counts();
  await this.engine.archive();
  await this.engine.rebuild("archive");
});
When("the same events are projected by a second storage backend", async function (this: Scenario) {
  this.before = await this.engine.counts();
  await this.engine.rebuild("second-backend");
});

When("it runs the install command for version {string} on {string}", async function (this: Scenario, version: string, platform: string) { this.lastResponse = await this.it.runInstallCommand(version, platform); });
When("it downloads {string}", async function (this: Scenario, path: string) { this.lastResponse = await this.it.follow(path); });
When("the daily totals are read", function (this: Scenario) { return this.engine.readDailyTotals(); });
When("it requests the widget {int} times in one day", function (this: Scenario, count: number) { return times(count, () => this.engine.widgetRequest(this.site!)); });
When("it requests the widget on {string}", async function (this: Scenario, date: string) { await this.at(date); await this.engine.widgetRequest(this.site!); });
When("a viewer at the address {string} loads that page", async function (this: Scenario, address: string) { this.lastResponse = await this.engine.widgetRequest(this.site!, address); });
When("it follows the fundraiser link {int} times", function (this: Scenario, count: number) { return times(count, async () => { this.lastResponse = await this.it.follow("/go/fundraiser"); }); });
When("it pledges {int} euros as {string}", function (this: Scenario, euros: number, email: string) { return this.it.pledge(euros, email); });

When("an agent asks for the metric {string}", function (this: Scenario, id: string) { return ask(this, metric(id)); });
When("an agent asks for the metric {string} through MCP and through HTTP", async function (this: Scenario, id: string) { await ask(this, metric(id), { over: "mcp" }); await ask(this, metric(id), { over: "http" }); });
When(/^an agent with (no token|an expired token) asks for the metric "([^"]+)"$/, function (this: Scenario, token: string, id: string) { return ask(this, metric(id), { token: token === "no token" ? "none" : "expired" }); });
When(/^an agent asks for (an unknown metric|a breakdown that isn't declared|a combination that isn't declared)$/, function (this: Scenario, question: string) {
  return ask(this, question === "an unknown metric" ? metric("bounce_rate") : question.startsWith("a breakdown") ? metric("visits", ["age"]) : metric("unique_daily", ["source", "country"]));
});
When("an agent asks for the funnel {string}", function (this: Scenario, funnel: string) { return ask(this, { tool: "get_funnel", arguments: { funnel, entryWeeks: WEEKS } }); });
When("an agent asks for the experiment", function (this: Scenario) { return ask(this, { tool: "get_experiment", arguments: { experiment: this.engine.config.experiment!.id } }); });
When("an agent asks for the data health", function (this: Scenario) { return ask(this, { tool: "get_data_health", arguments: {} }); });
When("an agent asks for the Core Web Vitals", function (this: Scenario) { return ask(this, metric("core_web_vitals")); });
When("an agent lists the live hosts", function (this: Scenario) { return ask(this, { tool: "list_live_hosts", arguments: {} }); });
When("an agent compares the metric {string} with the week before", function (this: Scenario, id: string) { return ask(this, { tool: "compare_periods", arguments: { metric: id, period: LAST_WEEK, against: WEEK_BEFORE } }); });
When("the metric {string} by {string} is asked for a public report", function (this: Scenario, id: string, by: string) { return ask(this, metric(id, [by]), { publicReport: true }); });
When("an agent calls each tool", async function (this: Scenario) {
  // list_metrics returns the catalogue, which has a scenario of its own.
  await ask(this, metric("visits"));
  await ask(this, { tool: "get_funnel", arguments: { funnel: "adopt", entryWeeks: WEEKS } });
  await ask(this, { tool: "compare_periods", arguments: { metric: "visits", period: LAST_WEEK, against: WEEK_BEFORE } });
  await ask(this, { tool: "list_live_hosts", arguments: {} });
  await ask(this, { tool: "get_data_health", arguments: {} });
  await ask(this, { tool: "get_retention", arguments: { entryWeeks: WEEKS } });
  await ask(this, { tool: "get_experiment", arguments: { experiment: this.engine.config.experiment!.id } });
});
When("an agent lists the metrics", async function (this: Scenario) { this.answers = await this.engine.metrics(); });
When("an agent lists the tools", async function (this: Scenario) { this.answers = await this.engine.tools(); });
When("a client opens the {string} view on two different days", async function (this: Scenario, name: string) {
  this.answers = [await this.engine.view(name)];
  await this.engine.passMinutes(24 * 60);
  await this.engine.recordTraffic(1);
  this.answers.push(await this.engine.view(name));
});
