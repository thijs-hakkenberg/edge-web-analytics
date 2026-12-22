import { DAY, isDay, startOfWeek, WEEK } from "../kernel/index.ts";
import type { Visitor, VisitorRules } from "./index.ts";

export const WINDOW_WEEKS = 13;
const FORMAT = /^1\.(\d{4})(\d{2})(\d{2})\.(\d{4})W(\d{2})\.([a-z0-9_-]+)\.((?:[a-z]\d)+)\.([a-z0-9_-]+)\.e([1-4])\.((?:[a-z][01])*)(?:\.x([a-z]))?$/;

export function formatVisitor(v: Visitor, rules: VisitorRules): string {
  const progress = Object.values(rules.funnels).map(({ code }) => `${code}${v.progress[code] ?? 0}`).join("");
  const flags = (rules.flags ?? []).map(({ code }) => `${code}${v.flags[code] ? 1 : 0}`).join("");
  return `1.${v.lastSeen.replaceAll("-", "")}.${v.entryWeek.replace("-", "")}.${v.source}.${progress}.${v.landing}.e${v.visits}.${flags}${v.variant ? `.x${v.variant}` : ""}`;
}

/** The visitor's own state, or null. Whatever the configuration doesn't know is dropped. */
export function readVisitor(cookies: string | null, rules: VisitorRules): Visitor | null {
  const value = valueOf(cookies, "vs");
  const parts = value && value.length <= 160 ? FORMAT.exec(value) : null;
  if (!parts) return null;
  const [, year, month, day, weekYear, week, source, progress, landing, visits, flags, variant] = parts;
  const lastSeen = `${year}-${month}-${day}`, entryWeek = `${weekYear}-W${week}`;
  if (!isDay(lastSeen) || Number.isNaN(startOfWeek(entryWeek))) return null;
  const pairs = (text: string) => Object.fromEntries((text.match(/../g) ?? []).map((pair) => [pair[0]!, Number(pair[1])]));
  const steps = pairs(progress!), marks = pairs(flags!);
  return {
    lastSeen, entryWeek, visits: Number(visits),
    source: [...rules.sources, "direct"].includes(source!) ? source! : "other",
    landing: Object.hasOwn(rules.landingGroups ?? {}, landing!) ? landing! : "other",
    progress: Object.fromEntries(Object.values(rules.funnels).map((f) => [f.code, Math.min(steps[f.code] ?? 0, f.steps.length)])),
    flags: Object.fromEntries((rules.flags ?? []).map(({ code }) => [code, marks[code] === 1])),
    variant: rules.experiment?.variants.includes(variant!) ? variant! : null,
  };
}

const ATTRIBUTES = "Path=/; Secure; HttpOnly; SameSite=Lax";
export const cookieHeader = (v: Visitor, rules: VisitorRules) => `vs=${formatVisitor(v, rules)}; Max-Age=${(WINDOW_WEEKS * WEEK) / 1000}; ${ATTRIBUTES}`;
export const clearedCookies = () => [`vs=; Max-Age=0; ${ATTRIBUTES}`];
export const optOutCookies = () => [...clearedCookies(), `vs_off=1; Max-Age=${(365 * DAY) / 1000}; ${ATTRIBUTES}`];

/** Global Privacy Control, or an earlier opt-out. */
export const refuses = (headers: Headers) => headers.get("sec-gpc") === "1" || valueOf(headers.get("cookie"), "vs_off") !== null;

function valueOf(cookies: string | null, name: string): string | null {
  for (const part of (cookies ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }
  return null;
}
