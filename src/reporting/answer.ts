import { externalTotals, liveHosts } from "../adoption-signals/index.ts";
import { type Confidence, freshness, lostEvents, readCombination, readRollup, referrers, stillPending } from "../collection/index.ts";
import { entrants, type ExperimentDefinition, type Funnels, readRetention, readSteps, versionsSeen, wilson } from "../funnel-measurement/index.ts";
import { DAY, dayOf, isDay, MINUTE, type Sql, startOfDay, startOfWeek, WEEK, weekOf } from "../kernel/index.ts";
import { CATALOGUE } from "./generated/catalogue.ts";
import type { Answer, AnswerRow, MetricDefinition, Warning } from "./index.ts";
import type { ToolRequest } from "./tools.ts";

export interface AnswerRules { cohorts: string[]; cohortPairs?: [string, string][]; funnels: Funnels; experiment?: ExperimentDefinition }
export interface Asked { now: number; rules: AnswerRules; /** Hide small groups, for publication. */ forPublic: boolean }

/** A question outside the catalogue. The message names what is allowed. */
export class Refusal extends Error {}

const FEW = 5, SMALL = 30;
const metrics = CATALOGUE.metrics as MetricDefinition[];
export const listMetrics = () => CATALOGUE;

const allowed = (what: string, given: string, options: string[]) => new Refusal(`Unknown ${what} "${given}". Allowed: ${options.join(", ") || "none"}.`);
const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
const share = (value: number, of: number) => (of > 0 ? value / of : null);

export function answer(sql: Sql, request: ToolRequest, asked: Asked): Answer {
  switch (request.tool) {
    case "query_metric": return queryMetric(sql, request.arguments, asked);
    case "compare_periods": return comparePeriods(sql, request.arguments, asked);
    case "get_funnel": return getFunnel(sql, request.arguments, asked);
    case "get_retention": return getRetention(sql, request.arguments, asked);
    case "get_experiment": return getExperiment(sql, request.arguments.experiment, asked);
    case "list_live_hosts": return listLiveHosts(sql, request.arguments.verifiedOnly ?? false, asked);
    case "get_data_health": return getDataHealth(sql, asked);
    case "list_metrics": throw new Refusal("list_metrics returns the catalogue, not an answer.");
  }
}

// --- the envelope

interface Period { from: string; to: string }

function envelope(sql: Sql, id: string, period: Period, asked: Asked, body: Pick<Answer, "value" | "confidence"> & Partial<Answer>, split?: string): Answer {
  const { definition, definition_version } = metrics.find((metric) => metric.id === id)!;
  const complete = asked.now >= startOfDay(period.to) + DAY + 30 * MINUTE;
  const warnings = new Set<Warning>(body.warnings);
  if (!complete) warnings.add("incomplete_period");
  if (lostEvents(sql, period)) warnings.add("collection_gap");
  let { value, rows } = body;
  if (asked.forPublic) {
    const hidden = tooSmall(rows ?? [], split);
    rows = rows?.map((row) => (hidden.has(row) ? { dimensions: row.dimensions, value: null, ...(row.linked !== undefined && { linked: row.linked }) } : row));
    if (hidden.size) warnings.add("suppressed_rows");
  }
  return {
    metric: id, definition, definition_version, period: { ...period, timezone: "UTC" }, fresh_as_of: freshness(sql), complete, value,
    ...(rows && { rows }), confidence: body.confidence, warnings: [...warnings], untrusted: body.untrusted ?? {},
  };
}
const few = (value: number | null | undefined) => typeof value === "number" && value > 0 && value < FEW;

/**
 * The rows a public report must hide. A single hidden row could be worked out from
 * the total, so the next smallest of its group go with it until five events and two
 * rows are hidden together.
 */
function tooSmall(rows: AnswerRow[], split = ""): Set<AnswerRow> {
  const hidden = new Set(rows.filter((row) => few(row.value) || few(row.of)));
  const groups = Map.groupBy(rows.filter((row) => split in row.dimensions), ({ dimensions: { [split]: _, ...others } }) => JSON.stringify(others));
  for (const group of groups.values()) {
    const shown = group.filter((row) => !hidden.has(row) && row.value).sort((a, b) => a.value! - b.value!);
    const gone = group.filter((row) => hidden.has(row));
    while (gone.length && shown.length && (gone.length < 2 || sum(gone.map((row) => row.value ?? 0)) < FEW)) {
      const next = shown.shift()!;
      gone.push(next); hidden.add(next);
    }
  }
  return hidden;
}

function checkPeriod({ from, to }: Period) {
  if (!isDay(from) || !isDay(to) || from > to) throw new Refusal(`Unknown period "${from}" to "${to}". Allowed: two UTC days as YYYY-MM-DD, the earliest first.`);
}
function daysOf(weeks: Period): Period {
  const start = startOfWeek(weeks.from), end = startOfWeek(weeks.to);
  if (!(start <= end)) throw new Refusal(`Unknown weeks "${weeks.from}" to "${weeks.to}". Allowed: two ISO weeks as YYYY-Www, the earliest first.`);
  return { from: dayOf(start), to: dayOf(end + WEEK - DAY) };
}

// --- metrics

function definitionOf(id: string): MetricDefinition {
  const metric = metrics.find((candidate) => candidate.id === id);
  if (!metric) throw allowed("metric", id, metrics.filter(({ tool }) => !tool).map((m) => m.id));
  if (metric.tool) throw new Refusal(`"${id}" isn't answered by this tool. Allowed: ${metric.tool}.`);
  return metric;
}
const total = (sql: Sql, id: string, period: Period, confidence?: Confidence) =>
  id === "external_totals" ? sum(externalTotals(sql, period.to).map(({ value }) => value))
    : sum((confidence ? readRollup(sql, id, period, "confidence", confidence) : readRollup(sql, id, period)).map((row) => row.total));

const certainty = (metric: MetricDefinition, confidence?: Confidence): Answer["confidence"] =>
  confidence ?? (metric.id === "external_totals" ? "external" : metric.owner === "collection" && metric.id !== "page_views" ? "confirmed" : "counted");

function queryMetric(sql: Sql, { metric: id, period, by = [], confidence }: Extract<ToolRequest, { tool: "query_metric" }>["arguments"], asked: Asked): Answer {
  const metric = definitionOf(id);
  checkPeriod(period);
  for (const dimension of by) if (!metric.breakdowns.includes(dimension)) throw allowed(`breakdown of ${id}`, dimension, metric.breakdowns);
  const pairs = metric.combinations ?? [];
  if (by.length === 2 && !pairs.some((pair) => by.every((dimension) => pair.includes(dimension))))
    throw allowed(`combination for ${id}`, by.join(" and "), pairs.map((pair) => pair.join(" and ")));
  if (confidence && id !== "page_views") throw new Refusal(`"${id}" has one confidence class. Allowed with a class: page_views.`);
  if (confidence && by.length) throw new Refusal("A class can't be broken down further. Allowed: a class without a breakdown, or by confidence.");

  // Currencies are never added up, so this one is always broken down.
  if (id === "pledged_amount") by = ["currency"];
  const value = id === "pledged_amount" ? null : total(sql, id, period, confidence);
  const paths: string[] = [];
  const name = (dimension: string, text: string) => (dimension === "path" ? `untrusted.paths[${paths.push(text.slice(0, 200)) - 1}]` : text);
  const found = id === "external_totals" && by.length ? externalTotals(sql, period.to).map((row) => ({ values: [`${row.service}:${row.key}`], total: row.value }))
    : by.length === 2 ? readCombination(sql, id, period, by as [string, string]) : by.length ? readRollup(sql, id, period, by[0]) : null;
  const rows = found?.map((row): AnswerRow => ({ dimensions: Object.fromEntries(by.map((dimension, index) => [dimension, name(dimension, row.values[index]!)])), value: row.total }));
  const arrivals = ["visits", "confirmed_page_views", "page_views"].includes(id) ? referrers(sql, period) : [];
  return envelope(sql, id, period, asked, {
    value, confidence: certainty(metric, confidence), ...(rows && { rows }),
    warnings: (value ?? SMALL) < SMALL && id !== "external_totals" ? ["small_sample"] : [],
    untrusted: { ...(arrivals.length && { referrers: arrivals }), ...(paths.length && { paths }) },
  }, by[0]);
}

function comparePeriods(sql: Sql, { metric: id, period, against }: Extract<ToolRequest, { tool: "compare_periods" }>["arguments"], asked: Asked): Answer {
  const metric = definitionOf(id);
  if (id === "pledged_amount") throw new Refusal("Currencies can't be added up. Allowed: query_metric by currency.");
  checkPeriod(period); checkPeriod(against);
  const [now, then] = [total(sql, id, period), total(sql, id, against)];
  const warnings: Warning[] = [];
  if (Math.min(now, then) < SMALL) warnings.push("small_sample");
  if (lostEvents(sql, against)) warnings.push("collection_gap");
  return envelope(sql, id, period, asked, {
    value: now - then, confidence: certainty(metric), warnings,
    rows: [{ dimensions: { period: `${period.from}/${period.to}` }, value: now, of: then, rate: share(now, then) }, { dimensions: { period: `${against.from}/${against.to}` }, value: then }],
  });
}

// --- funnels

function cohortOf(cohort: string | undefined, { rules }: Asked): string {
  const options = [...rules.cohorts, ...(rules.cohortPairs ?? []).map((pair) => pair.join("+"))];
  if (cohort && !options.includes(cohort)) throw allowed("cohort", cohort, options);
  return cohort ?? "all";
}

function getFunnel(sql: Sql, { funnel: id, version, entryWeeks, cohort }: Extract<ToolRequest, { tool: "get_funnel" }>["arguments"], asked: Asked): Answer {
  const funnel = Object.hasOwn(asked.rules.funnels, id) ? asked.rules.funnels[id] : undefined;
  if (!funnel) throw allowed("funnel", id, Object.keys(asked.rules.funnels));
  const period = daysOf(entryWeeks), dimension = cohortOf(cohort, asked);
  const counts = readSteps(sql, id, version ?? funnel.version, entryWeeks, dimension);
  // Someone becomes engaged on the way, so such groups are compared with everyone who joined them.
  const joined = /engagement|variant|flag:/.test(dimension) ? entrants(sql, entryWeeks, dimension) : null;
  const donated = externalTotals(sql, period.to);

  const count = (step: string, value: string, week: string) =>
    sum(counts.filter((row) => row.step === step && row.value === value && (week === "all" || row.entryWeek === week)).map((row) => row.total));
  const values = [...new Set([...counts, ...(joined ?? [])].map((row) => row.value))].sort();
  const weeks = ["all", ...new Set(counts.map((row) => row.entryWeek))];
  const rows = (values.length ? values : [cohort ? "" : "all"]).filter(Boolean).flatMap((value) => weeks.flatMap((week) => {
    const base = joined ? sum(joined.filter((row) => row.value === value && (week === "all" || row.entryWeek === week)).map((row) => row.total)) : count(funnel.steps[0]!.id, value, week);
    return funnel.steps.flatMap((step): AnswerRow[] => {
      const linked = step.linked !== false, external = step.on === "external_total";
      if (external && (week !== "all" || cohort)) return [];
      const reached = external ? sum(donated.filter(({ key }) => !step.key || key === step.key).map((row) => row.value)) : count(step.id, value, week);
      return [{
        dimensions: { entry_week: week, step: step.id, ...(cohort && { [cohort]: value }), confidence: external ? "external" : step.after || !linked ? "counted" : "confirmed" },
        value: reached, of: base, rate: share(reached, base), linked,
      }];
    });
  }));
  const goal = funnel.steps.findLast((step) => step.linked !== false && !step.after && !step.optional)!;
  const reached = readSteps(sql, id, version ?? funnel.version, entryWeeks, "all").filter((row) => row.step === goal.id);
  const warnings: Warning[] = [];
  if (funnel.steps.some((step) => step.linked === false)) warnings.push("unlinked_steps");
  if (versionsSeen(sql, id, entryWeeks).some((seen) => seen !== (version ?? funnel.version))) warnings.push("version_changed");
  if (sum(reached.map((row) => row.total)) < SMALL) warnings.push("small_sample");
  return envelope(sql, "funnel_step_count", period, asked, { value: sum(reached.map((row) => row.total)), confidence: "counted", rows, warnings }, cohort ?? "entry_week");
}

function getRetention(sql: Sql, { entryWeeks, cohort }: Extract<ToolRequest, { tool: "get_retention" }>["arguments"], asked: Asked): Answer {
  const period = daysOf(entryWeeks), dimension = cohortOf(cohort, asked);
  const counts = readRetention(sql, entryWeeks, dimension);
  const entered = counts.filter((row) => row.weeksSince === 0);
  const rows = counts.map((row): AnswerRow => {
    const of = sum(entered.filter((e) => e.entryWeek === row.entryWeek && e.value === row.value).map((e) => e.total));
    return { dimensions: { entry_week: row.entryWeek, weeks_since: String(row.weeksSince), ...(cohort && { [cohort]: row.value }) }, value: row.total, of, rate: share(row.total, of) };
  });
  const browsers = sum(entered.map((row) => row.total));
  const answered = envelope(sql, "retention", period, asked, { value: browsers, confidence: "confirmed", rows, warnings: browsers < SMALL ? ["small_sample"] : [] }, cohort ?? "entry_week");
  // Later weeks of the youngest cohort are still to come.
  return weekOf(asked.now) <= entryWeeks.to ? { ...answered, complete: false } : answered;
}

function getExperiment(sql: Sql, id: string, asked: Asked): Answer {
  const { experiment, funnels } = asked.rules;
  if (!experiment || experiment.id !== id) throw allowed("experiment", id, experiment ? [experiment.id] : []);
  const [funnel, step] = experiment.goal.split(".") as [string, string];
  const ends = isDay(experiment.ends) ? experiment.ends : dayOf(asked.now);
  const to = dayOf(Math.min(asked.now, startOfDay(ends)));
  // Declared without a start date, so everything counted for these variants is its own.
  const weeks = { from: "0000-W00", to: "9999-W99" };
  const exposed = entrants(sql, weeks, "variant"), reached = readSteps(sql, funnel, funnels[funnel]!.version, weeks, "variant").filter((row) => row.step === step);
  const rows = experiment.variants.map((variant): AnswerRow => {
    const of = sum(exposed.filter((row) => row.value === variant).map((row) => row.total));
    const value = sum(reached.filter((row) => row.value === variant).map((row) => row.total));
    return { dimensions: { variant }, value, of, rate: share(value, of), interval: wilson(Math.min(value, of), of) };
  });
  const enough = rows.every((row) => row.of! >= experiment.samplePerVariant);
  const from = exposed[0] ? dayOf(startOfWeek(exposed[0].entryWeek)) : to;
  // The value is the sample reached so far. The rates say the rest, and nothing here names a winner.
  return envelope(sql, "experiment_conversion", { from: from < to ? from : to, to }, asked, { value: Math.min(...rows.map((row) => row.of!)), confidence: "confirmed", rows, warnings: enough ? [] : ["sample_not_reached"] });
}

// --- hosts and health

function listLiveHosts(sql: Sql, verifiedOnly: boolean, asked: Asked): Answer {
  const hosts = liveHosts(sql, asked.now).filter((host) => !verifiedOnly || host.verifiedAt);
  const shown = hosts.slice(0, 200);
  const answered = envelope(sql, "live_hosts", { from: dayOf(asked.now - 30 * DAY), to: dayOf(asked.now) }, { ...asked, forPublic: false }, {
    value: hosts.length, confidence: "counted",
    rows: shown.map((host, index) => ({ dimensions: { host: `untrusted.hosts[${index}]`, verification: host.verifiedAt ? "verified" : "displayed", first_seen: host.firstSeen.slice(0, 10), last_seen: host.lastSeen.slice(0, 10) }, value: 1 })),
    untrusted: shown.length ? { hosts: shown.map(({ host }) => host.slice(0, 200)) } : {},
  });
  return answered;
}

function getDataHealth(sql: Sql, asked: Asked): Answer {
  const period = { from: dayOf(asked.now - 6 * DAY), to: dayOf(asked.now) };
  const views = total(sql, "page_views", period), confirmed = total(sql, "page_views", period, "confirmed");
  const newest = freshness(sql);
  const baseline = externalTotals(sql, period.to).filter(({ key }) => key === "baseline_page_views");
  const row = (measure: string, value: number | null, more: Partial<AnswerRow> = {}): AnswerRow => ({ dimensions: { measure }, value, ...more });
  return envelope(sql, "data_health", period, { ...asked, forPublic: false }, {
    value: share(confirmed, views), confidence: "counted",
    rows: [
      row("share_confirmed", share(confirmed, views) ?? 0, { of: views }),
      row("lost_events", lostEvents(sql, period)),
      row("page_views_awaiting_judgement", stillPending(sql)),
      row("minutes_since_last_event", newest ? Math.max(0, Math.round((asked.now - Date.parse(newest)) / MINUTE)) : null),
      ...baseline.map(({ value }) => row("baseline_page_views", value)),
    ],
  });
}
