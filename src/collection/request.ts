import { MAX_PATH } from "../kernel/index.ts";
import type { AnalyticsEvent } from "./index.ts";

/** What a request says about itself, without anything personal (ADR 017). */
export interface Arrival {
  path: string; source: string; visit: boolean; referrer?: string;
  country?: string; device?: AnalyticsEvent["device"]; bot: boolean; navigation: boolean;
}
export interface ArrivalRules { site: { origin: string }; sources: string[] }

const BOT = /bot\b|bot[/;-]|crawl|spider|slurp|archiver|preview|facebookexternalhit|embedly|lighthouse|headless|monitor|uptime|(?:gpt|claude|chatgpt|perplexity|cohere|google|amazon|meta|mistralai)[-_ ]?(?:bot|user|searchbot|extended|web|externalagent)|python-requests|scrapy|go-http-client/i;
export const isBot = (headers: Headers) => BOT.test(headers.get("user-agent") ?? "");

const HOST = /^(?=.{1,200}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/;
const bare = (host: string) => host.replace(/^www\./, "");

function referrerOf(headers: Headers): string | undefined {
  try {
    const host = new URL(headers.get("referer") ?? "").hostname.toLowerCase();
    return HOST.test(host) ? host : undefined;
  } catch {
    return undefined;
  }
}

export function describe(request: Request, rules: ArrivalRules): Arrival {
  const { headers } = request, url = new URL(request.url), agent = headers.get("user-agent") ?? "";
  const from = referrerOf(headers);
  const internal = ["same-origin", "same-site"].includes(headers.get("sec-fetch-site") ?? "")
    || (from !== undefined && [new URL(rules.site.origin).hostname, url.hostname].some((own) => bare(own) === bare(from)));
  const code = url.searchParams.get("utm_source")?.toLowerCase();
  const country = (request.cf as { country?: unknown } | undefined)?.country;
  return {
    path: url.pathname.slice(0, MAX_PATH),
    source: code ? (rules.sources.includes(code) ? code : "other") : from && !internal ? "other" : "direct",
    visit: !internal,
    ...(from && !internal && { referrer: from }),
    ...(typeof country === "string" && /^[A-Z0-9]{2}$/.test(country) && { country }),
    ...(/Mozilla/.test(agent) && { device: /iPad|Tablet|Android(?!.*Mobile)/.test(agent) ? "tablet" : /Mobi|iPhone/.test(agent) ? "mobile" : "desktop" }),
    bot: isBot(headers),
    navigation: headers.get("sec-fetch-mode") === "navigate" && headers.get("sec-fetch-dest") === "document",
  };
}
