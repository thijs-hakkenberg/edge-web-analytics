import { dayOf, matches, startOfDay, weekOf, weeksBetween } from "../kernel/index.ts";
import { WINDOW_WEEKS } from "./cookie.ts";
import type { Change, CohortAttribute, StepReached, Trigger, Visitor, VisitorRules } from "./index.ts";

/** Events that arrive together with the browser's own state. All others happen elsewhere. */
export const BROWSER_EVENTS = ["page_confirmed", "custom", "pledge_made", "fundraiser_clicked"];

const EU = "AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split(" ");
export const regionOf = (country: string | undefined, home: string) => (country === home ? "home" : country && EU.includes(country) ? "eu" : "world");

export const landingGroupOf = (path: string, rules: Pick<VisitorRules, "landingGroups">) =>
  Object.entries(rules.landingGroups ?? {}).find(([, patterns]) => patterns.some((pattern) => matches(pattern, path)))?.[0] ?? "other";

const fires = (wanted: Trigger, happened: Trigger) =>
  wanted.on === happened.on && (!wanted.key || wanted.key === happened.key) && (!wanted.path || matches(wanted.path, happened.path ?? ""));

const bucketOf = (visits: number) => (visits >= 4 ? "4+" : visits >= 2 ? "2-3" : "1");

function attributesOf(v: Visitor, region: string, rules: VisitorRules): CohortAttribute[] {
  const value = (dimension: string): string | null => {
    if (dimension === "source" || dimension === "landing" || dimension === "variant") return v[dimension];
    if (dimension === "region") return region;
    if (dimension === "engagement") return bucketOf(v.visits);
    const flag = rules.flags?.find(({ id }) => dimension === `flag:${id}`);
    return flag ? (v.flags[flag.code] ? "yes" : "no") : null;
  };
  const single = rules.cohorts.map((dimension) => [dimension, value(dimension)] as const);
  const pairs = (rules.cohortPairs ?? []).map(([a, b]) => [`${a}+${b}`, value(a) && value(b) ? `${value(a)}+${value(b)}` : null] as const);
  return [["all", "all"] as const, ...single, ...pairs]
    .flatMap(([dimension, known]) => (known ? [{ dimension, value: known, entryWeek: v.entryWeek }] : []));
}

export interface Signal extends Trigger { at: number; source: string; visit: boolean; country?: string; variant?: string | null }

/**
 * What a signal means for the browser that sent it. Null when the browser has no
 * state: only a confirmed page view can give it one (ADR 030).
 */
export function advance(before: Visitor | null, signal: Signal, rules: VisitorRules): Change | null {
  const confirmed = signal.on === "page_confirmed";
  if (!before && !confirmed) return null;

  const today = dayOf(signal.at), week = weekOf(signal.at);
  const age = before ? weeksBetween(before.entryWeek, week) : -1;
  const entry = confirmed && (age < 0 || age > WINDOW_WEEKS);
  const visitor: Visitor = entry
    ? { lastSeen: before?.lastSeen ?? "", entryWeek: week, source: signal.source, landing: landingGroupOf(signal.path ?? "/", rules), visits: 0, progress: {}, flags: {}, variant: before?.variant ?? null }
    : { ...before!, progress: { ...before!.progress }, flags: { ...before!.flags } };
  const change: Change = { visitor, steps: [], attributes: [], entered: [] };

  if (confirmed) {
    const last = visitor.lastSeen;
    const later = last < today;
    change.flags = { newDay: later, newWeek: later && (!last || weekOf(startOfDay(last)) !== week), newMonth: later && last.slice(0, 7) !== today.slice(0, 7) };
    if (!entry && change.flags.newWeek && age > 0) change.returnedAfter = age;
    if (later) visitor.lastSeen = today;
    if (entry || signal.visit) visitor.visits = Math.min(4, visitor.visits + 1);
    const running = rules.experiment && today <= rules.experiment.ends;
    if (!running) visitor.variant = null;
    else if (!visitor.variant && signal.variant) change.exposedTo = visitor.variant = signal.variant;
  }

  for (const flag of rules.flags ?? []) if (fires(flag, signal)) visitor.flags[flag.code] = true;
  for (const [funnel, { code, steps }] of Object.entries(rules.funnels)) {
    steps.forEach((step, index) => {
      if (!BROWSER_EVENTS.includes(step.on) || !fires(step, signal)) return;
      const reached = visitor.progress[code] ?? 0;
      const count = (id: string) => change.steps.push({ funnel, step: id } satisfies StepReached);
      steps.slice(reached, index).forEach((skipped) => { if (!skipped.optional && BROWSER_EVENTS.includes(skipped.on)) count(skipped.id); });
      if (step.optional) {
        // An optional step may come after a later one, so its own flag decides.
        const flag = rules.flags!.find((f) => f.on === step.on && f.key === step.key && f.path === step.path)!;
        if (entry || !before!.flags[flag.code]) count(step.id);
      } else if (index >= reached) count(step.id);
      visitor.progress[code] = Math.max(reached, index + 1);
    });
  }

  const region = regionOf(signal.country, rules.site.homeCountry);
  change.attributes = attributesOf(visitor, region, rules);
  const old = entry ? [] : attributesOf(before!, region, rules);
  change.entered = change.attributes.filter((now) => !now.dimension.split("+").includes("variant") && !old.some((was) => was.dimension === now.dimension && was.value === now.value));
  return change;
}
