import { matches, timeOf } from "../kernel/index.ts";
import type { VisitorFlags } from "../visitor-state/index.ts";
import type { AnalyticsEvent, Arrival, PageView, Report } from "./index.ts";

export type ContentTags = Record<string, { topic: string; intent: string; audience: string }>;

/** Tags are stored with the event: they count from the day they ship (ADR 022). */
export const tagsOf = (path: string, content: ContentTags | undefined) =>
  Object.entries(content ?? {}).find(([pattern]) => matches(pattern, path))?.[1] ?? {};

const place = (from: Pick<Arrival, "country" | "device">) => ({ ...(from.country && { country: from.country }), ...(from.device && { device: from.device }) });

export function pageServed(view: PageView, arrival: Arrival, content?: ContentTags): AnalyticsEvent {
  return {
    id: `${view.id}:s`, schema: 1, name: "page_served", at: timeOf(view.servedAt), pageViewId: view.id,
    path: view.path, source: view.source, ...place(arrival),
    data: { bot: arrival.bot, navigation: arrival.navigation, ...(arrival.referrer && { referrer: arrival.referrer }), ...tagsOf(view.path, content) },
  };
}

/** The event a report stands for. The page view and the sequence make a repeat harmless. */
export function reported(view: PageView, report: Report, about: { now: number; arrival: Arrival; flags?: VisitorFlags; content?: ContentTags }): AnalyticsEvent {
  const path = report.path ?? view.path, within = report.sequence > 0;
  const common = { id: `${view.id}:${report.sequence}`, schema: 1 as const, at: timeOf(about.now), pageViewId: view.id, path };
  if (report.type === "left") return { ...common, name: "page_left", data: { visible_seconds: report.visibleSeconds ?? 0 } };
  if (report.type === "custom") return { ...common, name: "custom", data: { key: report.key!, ...report.fields } };
  return {
    ...common, name: "page_confirmed", source: view.source, ...place(about.arrival), confidence: "confirmed",
    ...(about.flags && { visitor: about.flags }),
    data: { visit: view.visit && !within, within, ...tagsOf(path, about.content) },
  };
}
