import { Given } from "@cucumber/cucumber";
import type { Scenario } from "./world.ts";

Given("a browser", function (this: Scenario) { return this.meet({ kind: "browser" }); });
Given("a browser at the address {string}", function (this: Scenario, address: string) { return this.meet({ kind: "browser", address }); });
Given("a browser that sends Global Privacy Control", function (this: Scenario) { return this.meet({ kind: "browser", globalPrivacyControl: true }); });
Given("a browser that blocks the script", function (this: Scenario) { return this.meet({ kind: "browser", blocksScript: true }); });
Given("a browser with the cookie {string}", function (this: Scenario, cookie: string) { return this.meet({ kind: "browser", cookie }); });
Given("a browser saved on variant {string}", function (this: Scenario, variant: string) { return this.meet({ kind: "browser", variant }); });
Given("a client that never runs JavaScript", function (this: Scenario) { return this.meet({ kind: "no-script" }); });
Given("a declared crawler", function (this: Scenario) { return this.meet({ kind: "crawler" }); });
Given("a terminal in {string}", function (this: Scenario, country: string) { return this.meet({ kind: "terminal", country }); });
Given("a terminal in an automated build", function (this: Scenario) { return this.meet({ kind: "automated-build" }); });

Given("a browser that first visited from {string} on {string}", async function (this: Scenario, source: string, date: string) {
  await this.at(date);
  await this.meet({ kind: "browser" });
  await this.it.open("/", { source });
});
Given("{int} browsers that each made {int} visits", async function (this: Scenario, browsers: number, visits: number) {
  for (let b = 0; b < browsers; b++) {
    await this.meet({ kind: "browser" });
    for (let v = 0; v < visits; v++) await this.it.open("/", { referrerHost: "news.example.net" });
  }
});
Given("{int} browsers from {string}", async function (this: Scenario, browsers: number, source: string) {
  for (let b = 0; b < browsers; b++) {
    await this.meet({ kind: "browser" });
    await this.it.open("/", { source });
  }
});

Given("the site object is unavailable", function (this: Scenario) { return this.engine.breakStorage({ unavailable: true }); });
Given("the site object takes {int} seconds to answer", function (this: Scenario, delaySeconds: number) { return this.engine.breakStorage({ delaySeconds }); });
Given("the site object was unavailable for an hour", async function (this: Scenario) {
  await this.engine.breakStorage({ unavailable: true, forMinutes: 60 });
  await this.meet({ kind: "browser" });
  await this.it.open("/");
  await this.engine.passMinutes(61);
  await this.it.open("/");
});
Given("the origin lets {string} be cached", function (this: Scenario, path: string) { return this.engine.allowCaching(path); });
Given("a week of recorded traffic", function (this: Scenario) { return this.engine.recordTraffic(7); });

Given("a configuration in which a funnel uses an undeclared event", function (this: Scenario) {
  const { funnels, ...rest } = structuredClone(this.engine.config);
  this.before = { ...rest, funnels: { ...funnels, adopt: { code: "a", version: 1, steps: [{ id: "visit", on: "page_confirmed" }, { id: "x", on: "custom", key: "undeclared_event" }] } } };
});
Given("an experiment that has reached half its planned sample", async function (this: Scenario) {
  // The browsers are independent, so they can come 25 at a time.
  for (let left = this.engine.config.experiment!.samplePerVariant; left > 0; left -= 25)
    await Promise.all(Array.from({ length: Math.min(25, left) }, async () => (await this.engine.client({ kind: "browser" })).open("/")));
});

Given("the code host reports {int} downloads of version {string}", function (this: Scenario, total: number, version: string) { return this.engine.externalTotal("code_host", total, { version }); });
Given("the fundraiser reports {int} donations", function (this: Scenario, total: number) { return this.engine.externalTotal("fundraiser", total); });
Given("Cloudflare Web Analytics has measured the site", function (this: Scenario) { return this.engine.externalTotal("web_vitals", 1); });

const shows = async (scenario: Scenario, site: { host: string; marker?: boolean; redirectsChecks?: boolean }) => {
  scenario.site = site;
  await scenario.engine.widgetRequest(site);
};
Given("the public host {string} shows the widget with the project's marker", function (this: Scenario, host: string) { return shows(this, { host, marker: true }); });
Given("the public host {string} shows the widget without the project's marker", function (this: Scenario, host: string) { return shows(this, { host, marker: false }); });
Given("the host {string} requests the widget", function (this: Scenario, host: string) { return shows(this, { host }); });
Given("the public host {string} answers every check with a redirect", function (this: Scenario, host: string) { this.site = { host, redirectsChecks: true }; });
Given("the public host {string} first showed the widget on {string}", async function (this: Scenario, host: string, date: string) {
  await this.at(date);
  await shows(this, { host, marker: true });
});
