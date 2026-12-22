// What a scenario may do to the engine: only what the outside world can do, plus
// a clock, a way to break things, and a look at what was stored.
import type { AnalyticsEvent, Confidence } from "../../src/collection/index.ts";
import type { AnalyticsConfig } from "../../src/configuration.ts";
import type { StepCount } from "../../src/funnel-measurement/index.ts";
import type { Answer, MetricDefinition } from "../../src/reporting/index.ts";

export interface PageResult { status: number; body: string; headers: Headers; millisecondsWaited: number; variant: string | null }
export interface ReportResult { accepted: boolean; setCookie: string | null }

export interface ClientOptions {
  kind: "browser" | "no-script" | "crawler" | "terminal" | "automated-build";
  address?: string; country?: string; cookie?: string; variant?: string;
  globalPrivacyControl?: boolean; blocksScript?: boolean;
}

export interface Client {
  open(path: string, from?: { referrerHost?: string; source?: string }): Promise<PageResult>;
  report(key: string): Promise<ReportResult>;
  reportWith(fault: string): Promise<ReportResult>;
  repeatLastReport(): Promise<ReportResult>;
  floodReports(): Promise<ReportResult[]>;
  optOut(): Promise<void>;
  cookie(): Promise<string | null>;
  pages(): PageResult[];
  reports(): ReportResult[];
  follow(path: string): Promise<Response>;
  pledge(euros: number, email: string): Promise<void>;
  runInstallCommand(version: string, platform: string): Promise<Response>;
}

export interface WidgetSite { host: string; marker?: boolean; redirectsChecks?: boolean }
export type ToolCall = { tool: string; arguments: Record<string, unknown> };
export interface AskOptions { over?: "mcp" | "http"; token?: "valid" | "none" | "expired"; publicReport?: boolean }
export type Asked = { ok: true; answer: Answer } | { ok: false; status: number; message: string };

export interface Engine {
  config: AnalyticsConfig;
  setTime(iso: string): Promise<void>;
  passMinutes(minutes: number): Promise<void>;
  client(options: ClientOptions): Promise<Client>;
  originPage(path: string): Promise<string>;
  allowCaching(path: string): Promise<void>;
  breakStorage(how: { unavailable?: boolean; delaySeconds?: number; forMinutes?: number }): Promise<void>;

  deploy(config: unknown): Promise<{ accepted: boolean; message: string }>;
  recordTraffic(days: number): Promise<void>;
  archive(): Promise<void>;
  rebuild(from: "archive" | "second-backend"): Promise<void>;
  counts(): Promise<StepCount[]>;

  widgetRequest(site: WidgetSite, viewerAddress?: string): Promise<Response>;
  checksSentTo(host: string): Promise<{ url: string; followedRedirect: boolean }[]>;
  externalTotal(service: string, value: number, detail?: Record<string, string>): Promise<void>;
  readDailyTotals(): Promise<void>;

  ask(call: ToolCall, options?: AskOptions): Promise<Asked>;
  metrics(): Promise<MetricDefinition[]>;
  tools(): Promise<{ name: string; readOnly: boolean }[]>;
  queryLog(): Promise<{ agent: string; tool: string; at: string }[]>;
  view(name: string): Promise<{ layout: unknown; data: unknown }>;

  events(source?: "stored" | "archived"): Promise<AnalyticsEvent[]>;
  /** Everything persisted anywhere, as text. For proving that something is absent. */
  storedText(): Promise<string>;
  spans(): Promise<{ name: string; attributes: string }[]>;
  metric(id: string, filter?: { by?: Record<string, string>; confidence?: Confidence; on?: string }): Promise<number | null>;
}

/** Stands in until the Workers exist. Any use fails with the name of what is missing. */
export function engineUnderTest(): Engine {
  return new Proxy({} as Engine, {
    get: (_, member) => {
      throw new Error(`Not built yet: engine.${String(member)}. Implement the driver in tests/acceptance/engine.ts.`);
    },
  });
}
