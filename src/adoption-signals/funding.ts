import type { AnalyticsEvent } from "../collection/index.ts";
import { timeOf } from "../kernel/index.ts";

/** The site announces a stored pledge with this response header (ADR 030). */
export const PLEDGE_HEADER = "edge-analytics-pledge";
export interface Pledge { id: string; amount: number; currency: string }

export function readPledge(header: string | null): Pledge | null {
  const [, id, amount, currency] = /^id=([A-Za-z0-9_-]{1,64}); ?amount=(\d{1,12}); ?currency=([A-Z]{3})$/.exec(header ?? "") ?? [];
  return id ? { id, amount: Number(amount), currency: currency! } : null;
}
export const pledgeMade = (pledge: Pledge, now: number, source: string): AnalyticsEvent =>
  ({ id: `pledge:${pledge.id}`, schema: 1, name: "pledge_made", at: timeOf(now), source, data: { amount: pledge.amount, currency: pledge.currency } });
export const fundraiserClicked = (now: number, source: string): AnalyticsEvent =>
  ({ id: crypto.randomUUID(), schema: 1, name: "fundraiser_clicked", at: timeOf(now), source });
