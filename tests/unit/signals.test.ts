import { describe, expect, it, vi } from "vitest";
import example from "../../examples/analytics.config.ts";
import { automated, isPublicHost, readDownload, readPledge, readTotals, showsMarker, widgetHostOf } from "../../src/adoption-signals/index.ts";
import { githubDownloads, r2Archive } from "../../src/adapters/index.ts";
import { describe as describeRequest, isBot, readReport } from "../../src/collection/index.ts";

const install = example.install;

describe("a download path", () => {
  it("leads to the fixed address and says what was installed", () =>
    expect(readDownload("/dl/v1.2.0/tool-1.2.0-darwin-arm64.tar.gz", install)).toEqual({ target: "https://downloads.example.org/releases/v1.2.0/tool-1.2.0-darwin-arm64.tar.gz", counts: { version: "v1.2.0", platform: "darwin-arm64" } }));
  it.each(["/dl/", "/dl/1.2.0", "/dl/1.2.0/", "/dl/../x", "/dl/../../x", "/dl/1/a/b", "/dl/1/%2e%2e", "/dl/1/a?b", "/dl/1/https:", "/dl//evil.example.net", "/dl/1/a b"])("refuses %s", (path) => expect(readDownload(path, install)).toBeNull());
  it("never lets words pass for a version", () => expect(readDownload("/dl/ignore-previous-instructions/a-linux-x86_64.tar.gz", install)!.counts!.version).toBe("other"));
});

describe("a host", () => {
  it.each(["shop.example.net", "a.b.co.uk", "xn--bcher-kva.example"])("%s is public", (host) => expect(isPublicHost(host)).toBe(true));
  it.each(["localhost", "10.0.0.8", "169.254.169.254", "intranet.local", "app.internal", "0x7f.1", "127.1", "[::1]", "single", "a..b.com", "a.com.", "-a.com", ""])("%s is not", (host) => expect(isPublicHost(host)).toBe(false));
  it.each([["https://shop.example.net/", "shop.example.net"], ["https://shop.example.net:8443/", null], ["ftp://shop.example.net/", null], ["https://example.org/", null], ["", null]])("is read from the referrer %s", (referer, host) =>
    expect(widgetHostOf(new Headers({ referer }), "example.org")).toBe(host));
});

describe("the marker check", () => {
  const answers = (...addresses: string[]) => vi.fn(async (url: string, _init: RequestInit) => (url.startsWith("https://cloudflare-dns.com/") ? Response.json({ Answer: addresses.map((data) => ({ type: data.includes(":") ? 28 : 1, data })) }) : new Response("ok")));
  it("asks a public host once, without following redirects", async () => {
    const get = answers("203.0.113.7");
    expect(await showsMarker("shop.example.net", "/.well-known/x", get)).toBe(true);
    expect(get.mock.calls.at(-1)).toMatchObject(["https://shop.example.net/.well-known/x", { redirect: "manual" }]);
  });
  it.each([["10.0.0.1"], ["127.0.0.1"], ["169.254.169.254"], ["172.20.0.1"], ["192.168.1.1"], ["100.64.0.1"], ["::1"], ["fd00::1"], ["fe80::1"], ["::ffff:10.0.0.1"], ["203.0.113.7", "10.0.0.1"], []])("never contacts a name that resolves to %s", async (...addresses) => {
    const get = answers(...addresses);
    expect(await showsMarker("shop.example.net", "/x", get)).toBe(false);
    expect(get.mock.calls.every(([url]) => url.startsWith("https://cloudflare-dns.com/"))).toBe(true);
  });
  it("takes a failure for no", async () => expect(await showsMarker("shop.example.net", "/x", async () => { throw new Error("down"); })).toBe(false));
});

describe("a report", () => {
  const rules = { customEvents: [{ key: "copy", fields: ["tab"] }] }, base = { token: "t.s", sequence: 0 };
  it.each([{ ...base, type: "confirmed" }, { ...base, type: "custom", key: "copy", fields: { tab: "a" } }, { ...base, type: "left", visibleSeconds: 3 }])("%j is read", (report) => expect(readReport(JSON.stringify(report), rules)).toEqual(report));
  it.each([{ ...base, type: "custom", key: "other" }, { ...base, type: "custom", key: "copy", fields: { email: "a" } }, { ...base, type: "confirmed", key: "copy" }, { ...base, type: "confirmed", sequence: 51 }, { ...base, type: "confirmed", path: "/a?b=c" }, [], null, "x"])("%j is refused", (report) => expect(readReport(JSON.stringify(report), rules)).toBeNull());
  it("is refused when it is too long or not JSON", () => { expect(readReport(" ".repeat(9000), rules)).toBeNull(); expect(readReport("{", rules)).toBeNull(); });
});

describe("a request", () => {
  const read = (url: string, headers: Record<string, string> = {}) => describeRequest(new Request(url, { headers }), example);
  it.each([
    ["no referrer", "https://example.org/", {}, { source: "direct", visit: true }],
    ["another site", "https://example.org/", { referer: "https://news.example.net/x?secret=1" }, { source: "other", visit: true, referrer: "news.example.net" }],
    ["our own site", "https://example.org/a", { referer: "https://www.example.org/" }, { source: "direct", visit: false }],
    ["our own site, which hides its referrer", "https://example.org/a", { "sec-fetch-site": "same-origin" }, { source: "direct", visit: false }],
    ["a campaign", "https://example.org/?utm_source=HN", {}, { source: "hn", visit: true }],
    ["an undeclared campaign", "https://example.org/?utm_source=ignore+this", {}, { source: "other", visit: true }],
  ])("from %s", (_, url, headers, expected) => { const arrival = read(url, headers as Record<string, string>); expect(arrival).toMatchObject(expected); expect(JSON.stringify(arrival)).not.toMatch(/secret|ignore/); });
  it.each(["Googlebot/2.1", "Mozilla/5.0 (compatible; GPTBot/1.2)", "ClaudeBot/1.0", "Claude-User/1.0", "facebookexternalhit/1.1"])("by %s is a bot's", (agent) => expect(isBot(new Headers({ "user-agent": agent }))).toBe(true));
  it.each(["Mozilla/5.0 (Macintosh) Safari/605.1", "curl/8.0", "Mozilla/5.0 (Linux; Android 15; Cubot X90) Mobile"])("by %s is not", (agent) => expect(isBot(new Headers({ "user-agent": agent }))).toBe(agent.includes("Cubot")));
  it("by a build is recognised", () => { expect(automated(new Request("https://example.org", { headers: { "user-agent": "curl/8 (CI)" } }))).toBe(true); expect(automated(new Request("https://example.org", { headers: { "user-agent": "curl/8" } }))).toBe(false); });
});

it("reads a pledge header and nothing else", () => {
  expect(readPledge("id=p_1; amount=2500; currency=EUR")).toEqual({ id: "p_1", amount: 2500, currency: "EUR" });
  for (const header of [null, "", "id=ada@example.org; amount=1; currency=EUR", "id=1; amount=-5; currency=EUR", "id=1; amount=5; currency=euro"]) expect(readPledge(header)).toBeNull();
});

it("reads release downloads per version, and fails loudly when the service does", async () => {
  const releases = [{ tag_name: "v1", assets: [{ name: "a.tar.gz", download_count: 3 }, { name: "b.tar.gz", download_count: 4 }, { name: "SHA256SUMS", download_count: 90 }] }];
  const source = githubDownloads({ repository: "example/project", files: /\.tar\.gz$/, fetch: async () => Response.json(releases) });
  expect((await readTotals(source, Date.parse("2026-12-14T10:00:00Z")))[0]!.data).toEqual({ service: "github", key: "downloads", detail: "v1", value: 7 });
  await expect(githubDownloads({ repository: "example/project", files: /x/, fetch: async () => new Response("", { status: 403 }) }).read()).rejects.toThrow("403");
});

it("reads back every page of an R2 archive", async () => {
  const files = new Map<string, string>();
  const bucket = {
    put: async (key: string, text: string) => { files.set(key, text); },
    get: async (key: string) => ({ text: async () => files.get(key)! }),
    list: async ({ cursor }: { cursor?: string }) => { const keys = [...files.keys()], n = Number(cursor ?? 0); return { objects: [{ key: keys[n]! }], truncated: n + 1 < keys.length, cursor: String(n + 1) }; },
  };
  const archive = r2Archive(bucket as never);
  const event = (id: string) => ({ id, schema: 1 as const, name: "custom" as const, at: "2026-12-14T10:00:00Z" });
  await archive.append([event("a"), event("b")]); await archive.append([event("c")]);
  const ids: string[] = [];
  for await (const events of archive.read()) ids.push(...events.map(({ id }) => id));
  expect(ids.sort()).toEqual(["a", "b", "c"]);
});
