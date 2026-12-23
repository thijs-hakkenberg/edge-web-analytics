// The configuration file's shape, and the checks a schema can't express. It
// composes the contexts' definitions, so no context may import it: each receives
// its own part. Contract: contracts/input/analytics-config.schema.json
import type { InstallRules } from "./adoption-signals/index.ts";
import type { ContentTags, EventName } from "./collection/index.ts";
import type { ExperimentDefinition, Funnels } from "./funnel-measurement/index.ts";
import { validate } from "./generated/config.ts";
import { BROWSER_EVENTS } from "./visitor-state/index.ts";

export interface AnalyticsConfig {
  site: { origin: string; homeCountry: string; basePath: string };
  sources: string[];
  customEvents?: { key: string; fields?: string[] }[];
  flags?: { code: string; id: string; on: EventName; key?: string; path?: string }[];
  landingGroups?: Record<string, string[]>;
  cohorts: string[];
  cohortPairs?: [string, string][];
  content?: ContentTags;
  experiment?: ExperimentDefinition;
  funnels: Funnels;
  install?: InstallRules;
  widget?: { path: string; marker: string };
  redirects?: Record<string, { to: string; event: "fundraiser_clicked" }>;
}

export class ConfigurationError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(`The analytics configuration has ${problems.length === 1 ? "a problem" : `${problems.length} problems`}:\n${problems.map((p) => `- ${p}`).join("\n")}`);
    this.name = "ConfigurationError";
    this.problems = problems;
  }
}

export function problemsIn(config: AnalyticsConfig): string[] {
  const fits = validate as ((value: unknown) => boolean) & { errors?: { instancePath: string; message?: string; params?: { additionalProperty?: string } }[] };
  if (!fits(config)) return (fits.errors ?? []).map(({ instancePath, message, params }) => `${instancePath || "the configuration"} ${message}${params?.additionalProperty ? ` "${params.additionalProperty}"` : ""}`);

  const problems: string[] = [];
  const check = (holds: unknown, problem: string) => { if (!holds) problems.push(problem); };
  const unique = (values: string[], what: string) => check(new Set(values).size === values.length, `${what} must differ: ${values.join(", ")}`);
  const flags = config.flags ?? [], events = config.customEvents ?? [], funnels = Object.entries(config.funnels);

  check(!config.sources.some((source) => ["other", "direct"].includes(source)), 'sources can\'t contain "other" or "direct": the engine uses those itself');
  check(new URL(config.site.origin).origin === config.site.origin, "site.origin must be an origin without a path");
  check(config.site.basePath.length > 1 && !config.site.basePath.endsWith("/"), "site.basePath must be a path such as /_a");
  unique(funnels.map(([, { code }]) => code), "Letters of funnels");
  unique(flags.map(({ code }) => code), "Letters of flags");
  unique(events.map(({ key }) => key), "Keys of custom events");
  for (const { key, fields } of events) check(!fields?.includes("key"), `customEvents: "${key}" can't have a field called key`);

  const triggers = [
    ...flags.map((flag) => ({ where: `flag "${flag.id}"`, flag: true, linked: undefined, after: undefined, ...flag })),
    ...funnels.flatMap(([id, { steps }]) => steps.map((step) => ({ where: `funnel "${id}", step "${step.id}"`, flag: false, ...step }))),
  ];
  for (const { where, on, key, path, linked, after, flag } of triggers) {
    const inBrowser = BROWSER_EVENTS.includes(on);
    if (on === "custom") check(events.some((event) => event.key === key), `${where} uses the event "${key}", which customEvents doesn't declare`);
    else check(!key || on === "external_total", `${where}: only custom and external_total have a key`);
    check(!path || on === "page_confirmed", `${where}: only page_confirmed has a path`);
    if (flag) check(inBrowser, `${where} must depend on ${BROWSER_EVENTS.join(", ")}`);
    else {
      check(inBrowser || ["install_fetched", "install_ran", "widget_host_seen", "external_total"].includes(on), `${where} can't be counted from ${on}`);
      check(inBrowser || linked === false || after, `${where} happens outside the browser, so it needs linked: false`);
      check(!after || on === "widget_host_seen", `${where}: only widget_host_seen can have after`);
    }
  }
  for (const [id, { steps }] of funnels) {
    unique(steps.map((step) => step.id), `Steps of funnel "${id}"`);
    for (const step of steps.filter((s) => s.optional))
      check(flags.some((flag) => flag.on === step.on && flag.key === step.key && flag.path === step.path), `funnel "${id}", step "${step.id}" is optional, so it needs a flag for the same event`);
  }
  for (const cohort of config.cohorts) check(!cohort.startsWith("flag:") || flags.some(({ id }) => cohort === `flag:${id}`), `cohort "${cohort}" has no such flag`);
  for (const part of (config.cohortPairs ?? []).flat()) check(config.cohorts.includes(part), `cohortPairs uses "${part}", which cohorts doesn't declare`);
  if (config.experiment) {
    const [funnel, step] = config.experiment.goal.split(".");
    const goal = config.funnels[funnel!]?.steps.find(({ id }) => id === step);
    check(goal && BROWSER_EVENTS.includes(goal.on), `experiment.goal "${config.experiment.goal}" must be a funnel step in the browser`);
    check(config.cohorts.includes("variant"), 'an experiment needs the cohort "variant"');
  }
  if (Object.keys(config.redirects ?? {}).length) check(funnels.some(([, { steps }]) => steps.some(({ on }) => on === "fundraiser_clicked")), "redirects need a funnel step on fundraiser_clicked, which tells a first click from a repeat");
  try { new RegExp(config.install?.countedFiles ?? ""); } catch { problems.push("install.countedFiles isn't a valid regular expression"); }
  return problems;
}

/** Checks a configuration. A Worker that imports an invalid one doesn't deploy. */
export function defineAnalytics<const C extends AnalyticsConfig>(config: C): C {
  const problems = problemsIn(config);
  if (problems.length) throw new ConfigurationError(problems);
  return config;
}
