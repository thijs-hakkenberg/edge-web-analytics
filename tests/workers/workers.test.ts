import { createExecutionContext, env, SELF, waitOnExecutionContext } from "cloudflare:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { describe, expect, it } from "vitest";
import { resolveAdapters } from "../../src/adapters.ts";
import { issueAccess } from "../../src/reporting/index.ts";
import worker from "./harness.ts";

const token = () => issueAccess("agent-key-for-tests-only-0123456789", { name: "sdk", forPublic: false }, Date.now());

describe("with every default adapter", () => {
  it("a page gets a token, and its report a cookie", async () => {
    const ctx = createExecutionContext();
    const page = await worker.fetch(new Request("https://example.org/") as never, env, ctx);
    const body = await page.text(), sealed = /content="([^"]+)"/.exec(body)![1]!;
    expect(page.headers.get("cache-control")).toBe("private, no-store");
    expect(page.headers.get("etag")).toBeNull();
    await waitOnExecutionContext(ctx);
    const report = await SELF.fetch("https://example.org/_a/report", { method: "POST", body: JSON.stringify({ token: sealed, type: "confirmed", sequence: 0 }) });
    expect(report.status).toBe(204);
    expect(report.headers.get("set-cookie")).toMatch(/^vs=1\./);
  });
  it("a missing key leaves the page as it is", async () => {
    const ctx = createExecutionContext();
    const page = await worker.fetch(new Request("https://example.org/") as never, { ...env, TOKEN_KEY: undefined } as never, ctx);
    expect(await page.text()).toBe("<html><head></head><body>Hi</body></html>");
    expect(page.headers.get("etag")).toBe("1");
  });
  it("a missing agent key gives nobody access", async () => {
    const request = new Request("https://analytics.example.org/mcp", { method: "POST", headers: { authorization: `Bearer ${await token()}` } });
    expect((await worker.fetch(request as never, { ...env, AGENT_KEY: undefined } as never, createExecutionContext())).status).toBe(401);
  });
  it("storage is in the EU, or it is an error", () => {
    const asked: string[] = [], namespace = (fail?: string) => ({ jurisdiction: (where: string) => { asked.push(where); if (fail) throw new Error(fail); return { getByName: () => "eu" }; }, getByName: () => "anywhere" });
    const site = (fail?: string) => resolveAdapters({ SITE: namespace(fail) } as never).site();
    expect(site()).toBe("eu");
    expect(asked).toEqual(["eu"]);
    expect(() => site("jurisdiction unavailable")).toThrow("unavailable");
  });
  it("a widget host reaches storage once an hour", async () => {
    const { first } = resolveAdapters(env as never);
    expect([await first("shop 10:00", 3600), await first("shop 10:00", 3600), await first("shop 11:00", 3600)]).toEqual([true, false, true]);
  });
});

it("works with the official MCP client", async () => {
  const bearer = await token(), client = new Client({ name: "test", version: "1" });
  await client.connect(new StreamableHTTPClientTransport(new URL("https://analytics.example.org/mcp"), { fetch: (url, init) => SELF.fetch(url as string, init as never) as never, requestInit: { headers: { authorization: `Bearer ${bearer}` } } }));
  expect((await client.listTools()).tools).toHaveLength(8);
  const result = await client.callTool({ name: "query_metric", arguments: { metric: "visits", period: { from: "2026-12-14", to: "2026-12-20" } } });
  expect(result.structuredContent).toMatchObject({ metric: "visits", confidence: "confirmed" });
  expect((await client.callTool({ name: "query_metric", arguments: { metric: "nope", period: { from: "2026-12-14", to: "2026-12-20" } } })).isError).toBe(true);
  expect((await client.listResources()).resources.map(({ uri }) => uri)).toEqual(["a2ui://funnel-overview", "a2ui://channel-performance", "a2ui://live-hosts"]);
  expect((await client.readResource({ uri: "a2ui://live-hosts" })).contents[0]!.mimeType).toBe("application/a2ui+json");
  await client.close();
});
