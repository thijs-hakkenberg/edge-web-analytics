import type { AnalyticsEvent, EventName } from "../collection/index.ts";
import { hourOf, mac, weekOf } from "../kernel/index.ts";
import type { Change, CohortAttribute } from "../visitor-state/index.ts";
import type { Funnels } from "./index.ts";

/**
 * One event per attribute, each with a keyed ID of its own and a time rounded to
 * the hour, so that no stored field shows which belong to one browser (ADR 013).
 * The same seed gives the same IDs, which makes a repeated report harmless.
 */
export async function splitChange(change: Change, about: { seed: string; key: string; now: number; funnels: Funnels }): Promise<AnalyticsEvent[]> {
  const at = hourOf(about.now);
  const split = (name: EventName, cohort: CohortAttribute, more: Partial<AnalyticsEvent> = {}): AnalyticsEvent => ({ id: "", schema: 1, name, at, cohort, ...more });
  const events = [
    ...change.steps.flatMap(({ funnel, step }) => change.attributes.map((cohort) => split("funnel_step", cohort, { funnel: { id: funnel, version: about.funnels[funnel]!.version, step } }))),
    ...change.entered.map((cohort) => split("cohort_entered", cohort)),
    ...(change.returnedAfter ? change.attributes.map((cohort) => split("returned", cohort, { data: { weeks_since: change.returnedAfter! } })) : []),
    ...(change.exposedTo ? [split("experiment_exposed", { dimension: "variant", value: change.exposedTo, entryWeek: change.visitor.entryWeek })] : []),
  ];
  return Promise.all(events.map(async (event) => ({
    ...event, id: (await mac(about.key, [about.seed, event.name, event.funnel?.id, event.funnel?.step, event.cohort!.dimension].join(" "))).slice(0, 32),
  })));
}

/** Steps that happen outside a browser, from the event that proves them. They keep region only. */
export function deriveSteps(event: AnalyticsEvent, funnels: Funnels): AnalyticsEvent[] {
  const { data = {} } = event;
  if (!["install_fetched", "install_ran", "widget_host_seen"].includes(event.name)) return [];
  const host = event.name === "widget_host_seen";
  const at = Date.parse(event.at), entryWeek = weekOf(host ? Date.parse(String(data.first_seen)) : at);
  const cohorts = [{ dimension: "all", value: "all", entryWeek }, ...(data.region ? [{ dimension: "region", value: String(data.region), entryWeek }] : [])];
  return Object.entries(funnels).flatMap(([id, { version, steps }]) => steps
    .filter((step) => step.on === event.name && (!host || (step.after ? Number(data.days_live) >= step.after && Number(data.days_before) < step.after : data.first === true)))
    .flatMap((step) => cohorts.map((cohort): AnalyticsEvent => ({
      id: `${event.id}:${id}.${step.id}:${cohort.dimension}`, schema: 1, name: "funnel_step", at: hourOf(at), funnel: { id, version, step: step.id }, cohort,
    }))));
}
