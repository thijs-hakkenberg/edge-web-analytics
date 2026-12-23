import type { AnalyticsEvent } from "../collection/index.ts";
import { DAY, dayOf, rows, type Sql, timeOf } from "../kernel/index.ts";
import type { WidgetHost } from "./index.ts";

const RESERVED = ["localhost", "local", "internal", "intranet", "lan", "home", "corp", "private", "test", "invalid", "onion", "arpa"];

/** A name on the public internet. Addresses never qualify, whatever they point to. */
export function isPublicHost(host: string): boolean {
  if (host.length > 253 || !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(host)) return false;
  return !RESERVED.includes(host.split(".").at(-1)!);
}

export function widgetHostOf(headers: Headers, own: string): string | null {
  try {
    const { protocol, hostname, port } = new URL(headers.get("referer") ?? "");
    const host = hostname.toLowerCase();
    return /^https?:$/.test(protocol) && !port && host !== own && isPublicHost(host) ? host : null;
  } catch {
    return null;
  }
}

/** Notes that a host shows the widget. One event a day, and one check a day until it is verified. */
export function sightHost(sql: Sql, host: string, now: number): { event?: AnalyticsEvent; check: boolean } {
  const today = dayOf(now);
  const [known] = rows<{ first: string; last: string; verified: string | null }>(sql, "SELECT first_seen AS first, last_seen AS last, verified_at AS verified FROM widget_host WHERE host = ?", host);
  const check = !known?.verified && rows(sql, "INSERT INTO widget_check (host, checked_on) VALUES (?, ?) ON CONFLICT (host) DO UPDATE SET checked_on = excluded.checked_on WHERE checked_on < excluded.checked_on RETURNING host", host, today).length > 0;
  if (known && dayOf(Date.parse(known.last)) === today) return { check };
  const first = known ? Date.parse(known.first) : now;
  const days = (until: number) => Math.floor((until - first) / DAY);
  return {
    check,
    event: {
      id: `host:${host}:${today}`, schema: 1, name: "widget_host_seen", at: timeOf(now),
      data: { host, first: !known, first_seen: timeOf(first), days_live: days(now), days_before: known ? days(Date.parse(known.last)) : 0 },
    },
  };
}
export const hostVerified = (host: string, now: number): AnalyticsEvent => ({ id: `verified:${host}`, schema: 1, name: "widget_host_verified", at: timeOf(now), data: { host } });

export const liveHosts = (sql: Sql, now: number): WidgetHost[] =>
  rows(sql, "SELECT host, first_seen AS firstSeen, last_seen AS lastSeen, verified_at AS verifiedAt FROM widget_host WHERE last_seen >= ? ORDER BY first_seen, host LIMIT 1000", timeOf(now - 30 * DAY));

const PRIVATE_V4 = /^(0|10|127|169\.254|192\.168|192\.0\.0|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])|2[2-5]\d)\./;
const isPublicAddress = (address: string) => (address.includes(":") ? /^[23][0-9a-f]{3}:/i.test(address) : !PRIVATE_V4.test(address));

/**
 * Looks for the project's marker. The one request to an address a stranger chose:
 * public names that resolve to public addresses only, no redirects, five seconds,
 * and nothing read from the answer but its status (ADR 010).
 */
export async function showsMarker(host: string, marker: string, get: (url: string, init: RequestInit) => Promise<Response>): Promise<boolean> {
  if (!isPublicHost(host)) return false;
  try {
    const answers = await Promise.all(["A", "AAAA"].map(async (type) => {
      const response = await get(`https://cloudflare-dns.com/dns-query?name=${host}&type=${type}`, { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(5000) });
      return ((await response.json()) as { Answer?: { type: number; data: string }[] }).Answer ?? [];
    }));
    const addresses = answers.flat().filter(({ type }) => type === 1 || type === 28).map(({ data }) => data);
    if (!addresses.length || !addresses.every(isPublicAddress)) return false;
    const response = await get(`https://${host}${marker}`, { redirect: "manual", signal: AbortSignal.timeout(5000) });
    await response.body?.cancel();
    return response.status === 200;
  } catch {
    return false;
  }
}
