import { HOUR, MINUTE, seal, unseal } from "../kernel/index.ts";

/** What a token says. The visitor can read it, so it holds nothing they don't know. */
export interface PageView { id: string; servedAt: number; path: string; source: string; visit: boolean; variant: string | null }

export const issueToken = (key: string, v: PageView) => seal(key, [v.id, v.servedAt, v.path, v.source, v.visit ? 1 : 0, v.variant]);

export async function readToken(key: string, token: string): Promise<PageView | null> {
  const value = await unseal(key, token);
  if (!Array.isArray(value) || value.length !== 6) return null;
  const [id, servedAt, path, source, visit, variant] = value;
  return { id, servedAt, path, source, visit: visit === 1, variant };
}

/**
 * A page view confirms well before it would be classified as silent, so that it
 * is never counted as both. A tab that stays open may report for a day.
 */
export const confirmable = (view: PageView, now: number) => now - view.servedAt < 25 * MINUTE && view.servedAt - now < MINUTE;
export const usable = (view: PageView, now: number) => now - view.servedAt < 24 * HOUR && view.servedAt - now < MINUTE;

/** Adds the token, the script and the stylesheet probe, and applies the experiment's variant. */
export function dressPage(page: Response, dress: { token: string; base: string; variant: string | null }): Response {
  const { token, base, variant } = dress;
  // A print stylesheet is fetched by every rendering browser and blocks nothing.
  const added = `<meta name="page-view" content="${token}"><link rel="stylesheet" media="print" href="${base}/probe/${token}.css"><script src="${base}/script.js" async></script>`;
  let done = false;
  const rewriter = new HTMLRewriter().on("head", { element(head) { if (!done) head.append(added, { html: true }); done = true; } });
  if (variant) {
    rewriter.on("html", { element(html) { html.setAttribute("data-ewa-variant", variant); } });
    rewriter.on("[data-ewa-only]", { element(part) { if (part.getAttribute("data-ewa-only") !== variant) part.remove(); } });
  }
  const dressed = new Response(page.body, page);
  // The page may be cached behind the Collector. This copy, with its token, may not (ADR 007).
  dressed.headers.set("cache-control", "private, no-store");
  for (const name of ["etag", "last-modified", "expires", "content-length", "age"]) dressed.headers.delete(name);
  return rewriter.transform(dressed);
}
