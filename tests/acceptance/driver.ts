// Drives the engine from outside, over HTTP and MCP, as the world does.
import example from "../../examples/analytics.config.ts";
import type { AnalyticsEvent, Confidence } from "../../src/collection/index.ts";
import type { AnalyticsConfig } from "../../src/configuration.ts";
import type { StepCount } from "../../src/funnel-measurement/index.ts";
import { issueAccess } from "../../src/reporting/access.ts";
import type { MetricDefinition } from "../../src/reporting/index.ts";
import { MAX_AGE_FORMAT } from "./cookies.ts";
import type { Asked, AskOptions, Client, ClientOptions, Engine, PageResult, ReportResult, ToolCall, WidgetSite } from "./engine.ts";
import { AGENT_KEY, runtime } from "./runtime.ts";

const SITE = "https://example.org", QUERY = "https://analytics.example.org";
const AGENTS = {
  browser: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36",
  "no-script": "example-reader/1.0", crawler: "Mozilla/5.0 (compatible; ExampleBot/1.0; +https://example.net/bot)",
  terminal: "curl/8.11.0", "automated-build": "curl/8.11.0 (CI)",
};
const UI = { "io.modelcontextprotocol/clientCapabilities": { extensions: { "org.a2ui/ui": {} } } };
let scenarios = 0;

export class RunningEngine implements Engine {
  config = structuredClone(example) as unknown as AnalyticsConfig;
  /** Noon-ish on a Thursday, so that "last week" and "today" both have a past and a future. */
  now = Date.parse("2026-12-17T10:15:00Z");
  #started?: Promise<unknown>;

  async control<T = unknown>(name: string, body: object = {}): Promise<T> {
    await (this.#started ??= this.#send("reset", { name: `scenario-${process.pid}-${++scenarios}`, now: this.now }));
    return this.#send(name, body) as Promise<T>;
  }
  async #send(name: string, body: object) {
    const response = await (await runtime()).fetch(`https://control.example.org/${name}`, { method: "POST", body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`control ${name}: ${await response.text()}`);
    return response.json();
  }
  async fetch(url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
    // Starts the scenario's world if this is the first thing that happens.
    if (!this.#started) await this.control("time", { now: this.now });
    await this.#started;
    return (await runtime()).fetch(url, { redirect: "manual", ...init });
  }
  /** Everything the Collector does after answering is done. */
  settle() { return this.control("settle"); }
  object<T>(method: string, ...args: unknown[]) { return this.control<T>("object", { method, args }); }

  async setTime(iso: string) { this.now = Date.parse(iso); await this.control("time", { now: this.now }); }
  async passMinutes(minutes: number) {
    await this.settle();
    await this.setTime(new Date(this.now + minutes * 60_000).toISOString());
    await this.object("tick");
  }
  async client(options: ClientOptions): Promise<Client> { return new RunningClient(this, options); }
  async originPage(path: string) {
    return `<!doctype html><html lang="en"><head><title>Example Project</title></head><body><h1>${path}</h1><p data-ewa-only="a">Original</p><p data-ewa-only="b">Changed</p></body></html>`;
  }
  async allowCaching(path: string) { await this.control("cacheable", { path }); }
  async breakStorage(how: { unavailable?: boolean; delaySeconds?: number; forMinutes?: number }) { await this.control("broken", how); }

  async deploy(config: unknown) {
    const result = await this.control<{ accepted: boolean; message: string }>("deploy", config as object);
    if (result.accepted) this.config = config as AnalyticsConfig;
    return result;
  }
  async recordTraffic(days: number) {
    const end = this.now, kinds: ClientOptions[] = [{ kind: "browser", country: "NL" }, { kind: "browser", country: "DE" }, { kind: "browser", blocksScript: true }, { kind: "crawler" }, { kind: "terminal", country: "US" }];
    const visitors = await Promise.all(Array.from({ length: 10 }, (_, n) => this.client(kinds[n % kinds.length]!)));
    for (let day = days - 1; day >= 0; day--) {
      await this.setTime(new Date(end - day * 86_400_000).toISOString());
      for (const [n, visitor] of visitors.entries()) {
        if ((n + day) % 3 === 0) continue;
        if (n % 5 === 4) { await visitor.runInstallCommand("1.2.0", "linux-x86_64"); continue; }
        await visitor.open(["/", "/docs/hosting/nginx", "/support"][(n + day) % 3]!, n % 2 ? { source: "hn" } : { referrerHost: "news.example.net" });
        if (n % 5 < 2 && day % 2 === 0) { await visitor.report("copy_install"); await visitor.follow("/go/fundraiser"); }
      }
      await this.widgetRequest({ host: `site${day % 3}.example.net`, marker: day % 2 === 0 });
    }
    await this.externalTotal("fundraiser", 4);
    await this.settle();
  }
  async archive() { await this.settle(); await this.object("archiveNow"); }
  async rebuild(from: "archive" | "second-backend") {
    if (from === "second-backend") throw new Error("There is no second storage backend yet (R15)");
    const tables = ["rollup_hourly", "funnel_cohort", "retention_cohort", "widget_host", "external_total"];
    const dump = async () => JSON.stringify(await Promise.all(tables.map(async (table) => (await this.object<object[]>("dump", table)).map((row) => JSON.stringify(row)).sort())));
    const original = await dump();
    // Damage every count first: a rebuild that did nothing would otherwise pass.
    await this.object("damage", tables);
    if ((await dump()) === original) throw new Error("the counts weren't damaged");
    await this.object("rebuild");
    if ((await dump()) !== original) throw new Error("the rebuilt tables differ from the originals");
  }
  async counts(): Promise<StepCount[]> {
    await this.settle();
    const rows = await this.object<Record<string, any>[]>("dump", "funnel_cohort");
    return rows.map((row): StepCount => ({ funnel: row.funnel, version: row.version, entryWeek: row.entry_week, dimension: row.dimension, value: row.value, step: row.step, total: row.total }))
      .sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  }

  async widgetRequest(site: WidgetSite, viewerAddress = "198.51.100.4") {
    const { host, ...how } = site;
    await this.control("host", { host, ...how });
    const response = await this.fetch(`${SITE}/widget.svg`, { headers: { referer: `https://${host}/`, "user-agent": AGENTS.browser, "cf-connecting-ip": viewerAddress } });
    await this.settle();
    return response as unknown as Response;
  }
  async checksSentTo(host: string) {
    await this.settle();
    return (await this.control<{ checks: { url: string; followedRedirect: boolean }[] }>("world")).checks.filter(({ url }) => new URL(url).hostname === host);
  }
  async externalTotal(service: string, value: number, detail?: Record<string, string>) {
    if (service === "web_vitals") throw new Error("Core Web Vitals aren't read yet (R14)");
    await this.control("total", { service, key: service === "fundraiser" ? "donations" : "downloads", detail: detail?.version, value });
    if (service === "fundraiser") await this.readDailyTotals();
  }
  async readDailyTotals() { await this.object("totalsNow"); }

  async token(kind: "valid" | "none" | "expired" = "valid", forPublic = false) {
    if (kind === "none") return undefined;
    return issueAccess(AGENT_KEY, { name: "test-agent", forPublic }, kind === "expired" ? this.now - 2 * 86_400_000 : this.now);
  }
  async mcp(method: string, params: object, token: string | undefined) {
    const response = await this.fetch(`${QUERY}/mcp`, { method: "POST", headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
    return { status: response.status, body: (await response.json()) as any };
  }
  async ask(call: ToolCall, { over = "http", token = "valid", publicReport = false }: AskOptions = {}): Promise<Asked> {
    await this.settle();
    const access = await this.token(token, publicReport);
    if (over === "mcp") {
      const { status, body } = await this.mcp("tools/call", { name: call.tool, arguments: call.arguments }, access);
      if (status !== 200) return { ok: false, status, message: body.error };
      if (body.error || body.result.isError) return { ok: false, status: 400, message: body.error?.message ?? body.result.content[0].text };
      return { ok: true, answer: body.result.structuredContent };
    }
    const response = await this.fetch(`${QUERY}/api/v1/${call.tool}`, { method: "POST", body: JSON.stringify(call.arguments), headers: access ? { authorization: `Bearer ${access}` } : {} });
    const body = (await response.json()) as any;
    return response.ok ? { ok: true, answer: body } : { ok: false, status: response.status, message: body.error };
  }
  async metrics(): Promise<MetricDefinition[]> {
    const { body } = await this.mcp("tools/call", { name: "list_metrics", arguments: {} }, await this.token());
    return body.result.structuredContent.metrics;
  }
  async tools() {
    const { body } = await this.mcp("tools/list", {}, await this.token());
    return body.result.tools.map((tool: any) => ({ name: tool.name, readOnly: tool.annotations.readOnlyHint }));
  }
  async queryLog() { return this.object<{ agent: string; tool: string; at: string }[]>("dump", "query_log"); }
  async view(name: string) {
    await this.settle();
    const token = await this.token(), { body: list } = await this.mcp("resources/list", {}, token);
    const { uri } = list.result.resources.find((resource: any) => resource.name === name);
    const calls: Record<string, [string, object]> = {
      "funnel overview": ["get_funnel", { funnel: "adopt", entryWeeks: { from: "2026-W37", to: "2026-W52" } }],
      "channel performance": ["query_metric", { metric: "visits", period: { from: "2026-12-01", to: "2026-12-31" }, by: ["source"] }],
      "live hosts": ["list_live_hosts", {}],
    };
    const [tool, args] = calls[name]!;
    const { body: layout } = await this.mcp("resources/read", { uri }, token);
    const { body: called } = await this.mcp("tools/call", { name: tool, arguments: args, _meta: UI }, token);
    const data = called.result.content.find((part: any) => part.type === "resource");
    if (data.resource.uri !== uri) throw new Error("the data belongs to another view");
    return { layout: JSON.parse(layout.result.contents[0].text), data: JSON.parse(data.resource.text) };
  }

  async events(source: "stored" | "archived" = "stored"): Promise<AnalyticsEvent[]> {
    await this.settle();
    if (source === "archived") return (await this.control<{ archive: AnalyticsEvent[] }>("world")).archive;
    return (await this.object<{ body: string }[]>("dump", "events")).map(({ body }) => JSON.parse(body));
  }
  async storedText() {
    await this.settle();
    return (await this.object<string>("everything")) + JSON.stringify(await this.control("world"));
  }
  async spans() { await this.settle(); return (await this.control<{ spans: { name: string; attributes: string }[] }>("world")).spans; }
  async metric(id: string, { by, confidence, on }: { by?: Record<string, string>; confidence?: Confidence; on?: string } = {}) {
    const period = on ? { from: on, to: on } : { from: "2026-08-01", to: "2027-01-31" };
    const asked = await this.ask({ tool: "query_metric", arguments: { metric: id, period, ...(by && { by: Object.keys(by) }), ...(confidence && { confidence }) } });
    if (!asked.ok) throw new Error(asked.message);
    if (!by) return asked.answer.value;
    return asked.answer.rows!.find(({ dimensions }) => Object.entries(by).every(([key, value]) => dimensions[key] === value))?.value ?? 0;
  }
}

class RunningClient implements Client {
  #engine: RunningEngine; #options: ClientOptions;
  #jar = new Map<string, { value: string; expires: number }>();
  #pages: PageResult[] = []; #reports: ReportResult[] = [];
  #token = ""; #sequence = 0; #last: object = {};

  constructor(engine: RunningEngine, options: ClientOptions) {
    this.#engine = engine; this.#options = options;
    const never = Number.POSITIVE_INFINITY;
    if (options.cookie) this.#jar.set("vs", { value: options.cookie.replace(/^vs=/, ""), expires: never });
    if (options.variant) this.#jar.set("vs", { value: `1.20261216.2026W51.direct.a1h1f1.home.e1.s0p0.x${options.variant}`, expires: never });
  }
  #headers(more: Record<string, string> = {}): Record<string, string> {
    const cookies = [...this.#jar].filter(([, { expires }]) => expires > this.#engine.now).map(([name, { value }]) => `${name}=${value}`).join("; ");
    return {
      "user-agent": AGENTS[this.#options.kind], "cf-connecting-ip": this.#options.address ?? "198.51.100.9",
      ...(cookies && { cookie: cookies }), ...(this.#options.globalPrivacyControl && { "sec-gpc": "1" }), ...more,
    };
  }
  async #fetch(path: string, init: { method?: string; body?: string; headers?: Record<string, string> } = {}) {
    const response = await this.#engine.fetch(path.startsWith("http") ? path : SITE + path, { ...init, headers: { ...this.#headers(init.headers), "x-simulated-country": this.#options.country ?? "NL" } });
    for (const cookie of response.headers.getSetCookie()) {
      const [, name, value, age] = MAX_AGE_FORMAT.exec(cookie)!;
      this.#jar.set(name!, { value: value!, expires: this.#engine.now + Number(age) * 1000 });
    }
    return response as unknown as Response;
  }
  async #load(path: string, from: { referrerHost?: string; source?: string } = {}) {
    const url = new URL(path, SITE);
    if (from.source) url.searchParams.set("utm_source", from.source);
    const browser = this.#options.kind === "browser";
    const started = performance.now();
    const response = await this.#fetch(url.href, { headers: {
      ...(from.referrerHost && { referer: `https://${from.referrerHost}/` }),
      ...(browser && { "sec-fetch-mode": "navigate", "sec-fetch-dest": "document", "sec-fetch-site": from.referrerHost === "example.org" ? "same-origin" : from.referrerHost ? "cross-site" : "none" }),
    } });
    const body = await response.text();
    this.#pages.push({ status: response.status, body, headers: response.headers, millisecondsWaited: performance.now() - started, variant: /data-ewa-variant="([a-z])"/.exec(body)?.[1] ?? null });
    this.#token = /<meta name="page-view" content="([^"]+)"/.exec(body)?.[1] ?? "";
    this.#sequence = 0;
    return body;
  }
  async open(path: string, from?: { referrerHost?: string; source?: string }) {
    const body = await this.#load(path, from);
    if (this.#options.kind === "browser" && this.#token) {
      const probe = /href="([^"]+\/probe\/[^"]+)"/.exec(body)![1]!;
      await this.#fetch(probe);
      if (!this.#options.blocksScript) await this.#send({ type: "confirmed" });
    }
    return this.#pages.at(-1)!;
  }
  async #send(report: object, whole = false): Promise<ReportResult> {
    this.#last = whole ? report : { token: this.#token, sequence: this.#sequence++, ...report };
    return this.repeatLastReport();
  }
  async repeatLastReport() {
    const response = await this.#fetch("/_a/report", { method: "POST", body: JSON.stringify(this.#last) });
    const result = { accepted: response.status === 204, setCookie: response.headers.get("set-cookie") };
    this.#reports.push(result);
    return result;
  }
  report(key: string) { return this.#send({ type: "custom", key }); }
  async reportWith(fault: string) {
    await this.#load("/");
    const token = this.#token, forged = `${token.slice(0, -2)}${token.endsWith("AA") ? "BB" : "AA"}`;
    if (fault === "an expired token") await this.#engine.setTime(new Date(this.#engine.now + 25 * 3_600_000).toISOString());
    const reports: Record<string, object> = {
      "a forged token": { token: forged, type: "confirmed", sequence: 0 }, "an expired token": { token, type: "confirmed", sequence: 0 }, "no token": { type: "confirmed", sequence: 0 },
      "an undeclared event": { token, type: "custom", key: "mouse_moved", sequence: 0 }, "an undeclared field": { token, type: "custom", key: "copy_install", fields: { email: "ada@example.org" }, sequence: 0 },
    };
    return this.#send(reports[fault]!, true);
  }
  async floodReports() {
    const results: ReportResult[] = [];
    for (let n = 0; n < 60; n++) results.push(await this.report("copy_install"));
    return results;
  }
  async optOut() { await this.#fetch("/_a/opt-out", { method: "POST" }); }
  async cookie() { const cookie = this.#jar.get("vs"); return cookie && cookie.expires > this.#engine.now ? cookie.value : null; }
  pages() { return this.#pages; }
  reports() { return this.#reports; }
  follow(path: string) { return this.#fetch(path); }
  async pledge(euros: number, email: string) { await this.#fetch("/pledge", { method: "POST", body: JSON.stringify({ euros, email }) }); }
  async runInstallCommand(version: string, platform: string) {
    await this.#fetch("/install.sh");
    await this.#fetch(`/dl/${version}/SHA256SUMS`);
    return this.#fetch(`/dl/${version}/example-project-${version}-${platform}.tar.gz`);
  }
}
