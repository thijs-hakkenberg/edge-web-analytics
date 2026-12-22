// The storage object. It runs the contexts' rules in one transaction and holds none of its own.
import { DurableObject } from "cloudflare:workers";
import { type AdaptersOf, type Adapters, type AnalyticsEnv, resolveAdapters } from "./adapters.ts";
import { hostVerified, projectSignals, readTotals, sightHost } from "./adoption-signals/index.ts";
import { accept, type AnalyticsEvent, classify, CLASSIFY_AFTER, expectConfirmation, projectPages, readEvents, recordGap, sawProbe, stillPending, storedEvents } from "./collection/index.ts";
import type { AnalyticsConfig } from "./configuration.ts";
import { deriveSteps, projectFunnels } from "./funnel-measurement/index.ts";
import { TABLES } from "./generated/tables.ts";
import { DAY, dayOf, HOUR, MINUTE, rows, type Sql, startOfDay, timeOf } from "./kernel/index.ts";
import { type Agent, answer, type Answer, logQuery, Refusal, type ToolRequest } from "./reporting/index.ts";

export interface Gap { from: number; to: number; lost: number }
export type Answered = { ok: true; answer: Answer } | { ok: false; message: string };

/** What the Workers ask of storage. */
export interface SiteStore {
  accept(events: AnalyticsEvent[], gap?: Gap): Promise<void>;
  probe(view: { id: string; servedAt: number }): Promise<void>;
  /** True when the host should be checked for the project's marker now. */
  sight(host: string): Promise<boolean>;
  verified(host: string): Promise<void>;
  answer(request: ToolRequest, agent: Agent): Promise<Answered>;
  log(agent: Agent, tool: string): Promise<void>;
  rebuild(): Promise<{ events: number }>;
}

/** The class a deployment exports. Written out, because a declaration file can't describe a class made inside a function. */
export type SiteObjectClass<Env> = new (ctx: DurableObjectState, env: Env) => DurableObject<Env> & SiteStore & {
  store(events: AnalyticsEvent[]): number;
  alarm(): Promise<void>;
  archive(): Promise<void>;
  readTotals(): Promise<void>;
};

/** Counts that can be thrown away and made again from the events. */
const PROJECTIONS = ["rollup_hourly", "funnel_cohort", "retention_cohort", "widget_host", "external_total"];
const KEEP = 90 * DAY;

const project = (sql: Sql, event: AnalyticsEvent) => { projectPages(sql, event); projectFunnels(sql, event); projectSignals(sql, event); };

export function createSiteObject<Env extends AnalyticsEnv>(config: AnalyticsConfig, adaptersOf?: AdaptersOf<Env>): SiteObjectClass<Env> {
  return class SiteObject extends DurableObject<Env> implements SiteStore {
    readonly sql: Sql;
    readonly adapters: Adapters;

    constructor(ctx: DurableObjectState, env: Env) {
      super(ctx, env);
      this.adapters = resolveAdapters(env, adaptersOf);
      ctx.storage.sql.exec(TABLES);
      this.sql = ctx.storage.sql as unknown as Sql;
    }

    /** An event and every count it changes, or neither (ADR 008). */
    store(events: AnalyticsEvent[]) {
      return this.ctx.storage.transactionSync(() => {
        const fresh = accept(this.sql, events);
        const all = [...fresh, ...accept(this.sql, fresh.flatMap((event) => deriveSteps(event, config.funnels)))];
        for (const event of all) { expectConfirmation(this.sql, event); project(this.sql, event); }
        return all.length;
      });
    }

    async accept(events: AnalyticsEvent[], gap?: Gap) {
      await this.adapters.trace("projection.accept", { events: events.length }, async () => {
        if (gap) recordGap(this.sql, gap);
        this.store(events);
        await this.wakeWithin(CLASSIFY_AFTER + MINUTE);
      });
    }
    async probe(view: { id: string; servedAt: number }) { sawProbe(this.sql, view); }

    async sight(host: string) {
      const { event, check } = sightHost(this.sql, host, this.adapters.now());
      if (event) this.store([event]);
      return check;
    }
    async verified(host: string) { this.store([hostVerified(host, this.adapters.now())]); }

    async answer(request: ToolRequest, agent: Agent): Promise<Answered> {
      try {
        return { ok: true, answer: answer(this.sql, request, { now: this.adapters.now(), rules: config, forPublic: agent.forPublic }) };
      } catch (error) {
        if (error instanceof Refusal) return { ok: false, message: error.message };
        throw error;
      }
    }
    async log(agent: Agent, tool: string) { logQuery(this.sql, agent.name, tool, this.adapters.now()); }

    // --- maintenance

    async wakeWithin(delay: number) {
      const at = this.adapters.now() + delay, set = await this.ctx.storage.getAlarm();
      if (set === null || set > at) await this.ctx.storage.setAlarm(at);
    }

    override async alarm() {
      const now = this.adapters.now();
      this.store(classify(this.sql, now));
      // One failing service must not stop the rest. The next hour tries again.
      for (const [task, every, run] of [["totals", DAY, () => this.readTotals()], ["archive", HOUR, () => this.archive()]] as const)
        if (this.isDue(task, every, now)) {
          try {
            await this.adapters.trace(`projection.${task}`, {}, run);
            this.sql.exec("INSERT INTO maintenance (task, done_at) VALUES (?, ?) ON CONFLICT (task) DO UPDATE SET done_at = excluded.done_at", task, timeOf(now));
          } catch (error) {
            console.error(`${task} failed`, error instanceof Error ? error.message : "unknown");
          }
        }
      await this.wakeWithin(stillPending(this.sql) ? 5 * MINUTE : HOUR);
    }
    isDue(task: string, every: number, now: number) {
      const [last] = rows<{ at: string }>(this.sql, "SELECT done_at AS at FROM maintenance WHERE task = ?", task);
      return !last || (every === DAY ? dayOf(Date.parse(last.at)) < dayOf(now) : now - Date.parse(last.at) >= every - MINUTE);
    }

    async readTotals() {
      const read = await Promise.allSettled(this.adapters.totals.map((source) => readTotals(source, this.adapters.now())));
      for (const result of read) if (result.status === "fulfilled") this.store(result.value);
      const failed = read.find((result) => result.status === "rejected");
      if (failed) throw failed.reason;
    }

    /** Copies events out, and deletes what is copied and older than 90 days. A crash in between repeats a batch, which readers ignore by ID. */
    async archive() {
      const { archive, now } = this.adapters;
      if (archive)
        for (let batch = readEvents(this.sql, 500); batch.length; batch = readEvents(this.sql, 500)) {
          await archive.append(batch);
          this.ctx.storage.transactionSync(() => { for (const { id } of batch) this.sql.exec("UPDATE events SET archived = 1 WHERE id = ?", id); });
        }
      const oldest = timeOf(startOfDay(dayOf(now() - KEEP)));
      this.sql.exec(`DELETE FROM events WHERE at < ? ${archive ? "AND archived = 1" : ""}`, oldest);
      for (const [table, column] of [["query_log", "at"], ["collection_gap", "ended"], ["widget_check", "checked_on"]]) this.sql.exec(`DELETE FROM ${table} WHERE ${column} < ?`, oldest);
    }

    /**
     * Makes every count again from the archive and the stored events. The new counts
     * are built beside the old ones and replace them in one step.
     */
    async rebuild() {
      const { archive } = this.adapters;
      if (!archive?.read) throw new Error("Rebuilding needs an archive that can be read back");
      const tables = [...PROJECTIONS, "replayed"], pattern = new RegExp(`\\b(${PROJECTIONS.join("|")})\\b`, "g");
      const aside: Sql = { exec: (query, ...values) => this.sql.exec(query.replace(pattern, "next_$1"), ...values) };
      const clear = () => { for (const table of tables) this.sql.exec(`DROP TABLE IF EXISTS next_${table}`); };
      const replay = (events: AnalyticsEvent[]) => {
        for (const event of events)
          if (rows(this.sql, "INSERT INTO next_replayed (id) VALUES (?) ON CONFLICT DO NOTHING RETURNING id", event.id).length) project(aside, event);
      };
      clear();
      for (const create of TABLES.replace(/^--.*$/gm, "").split(";").filter((statement) => PROJECTIONS.some((table) => statement.includes(`CREATE TABLE IF NOT EXISTS ${table} `)))) aside.exec(create);
      this.sql.exec("CREATE TABLE next_replayed (id TEXT PRIMARY KEY) WITHOUT ROWID");
      try {
        for await (const events of archive.read()) this.ctx.storage.transactionSync(() => replay(events));
        return this.ctx.storage.transactionSync(() => {
          // No await in here, so nothing can be accepted between the last event and the switch.
          for (const events of storedEvents(this.sql)) replay(events);
          const [{ n } = { n: 0 }] = rows<{ n: number }>(this.sql, "SELECT count(*) AS n FROM next_replayed");
          for (const table of PROJECTIONS) {
            this.sql.exec(`DELETE FROM ${table}`);
            this.sql.exec(`INSERT INTO ${table} SELECT * FROM next_${table}`);
          }
          return { events: n };
        });
      } finally {
        clear();
      }
    }
  };
}
