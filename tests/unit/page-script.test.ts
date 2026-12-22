import { createContext, Script } from "node:vm";
import { describe, expect, it } from "vitest";
import { PAGE_SCRIPT, readReport } from "../../src/collection/index.ts";

/** Just enough of a page for the script to run in. */
function page({ token = "t.s" as string | null, answer = (): number => 204 } = {}) {
  const sent: { url: string; body: any }[] = [], listeners: Record<string, ((event: any) => void)[]> = {}, seen: any[] = [];
  class Element { attributes: Record<string, string>; constructor(attributes: Record<string, string>) { this.attributes = attributes; }
    closest(selector: string) { return selector.slice(1, -1) in this.attributes ? this : null; } getAttribute(name: string) { return this.attributes[name] ?? null; } }
  const element = new Element({ "data-ewa-seen": "install_seen" });
  const location = { pathname: "/" }, move = (_: unknown, __: string, path: string) => { location.pathname = path; };
  const window: Record<string, unknown> = {
    document: { querySelector: () => (token ? { content: token } : null), currentScript: { src: "https://example.org/_a/script.js" }, readyState: "complete", querySelectorAll: () => [element], visibilityState: "visible" },
    location, history: { pushState: move, replaceState: move }, Element, Date, Math, JSON, Promise,
    addEventListener: (name: string, listener: (event: any) => void) => (listeners[name] ??= []).push(listener),
    IntersectionObserver: class { constructor(callback: (entries: any[]) => void) { seen.push(callback); } observe() {} unobserve() {} },
    fetch: async (url: string, init: { body?: string }) => { sent.push({ url, body: init.body && JSON.parse(init.body) }); return { status: answer() }; },
  };
  window.window = window;
  new Script(PAGE_SCRIPT).runInContext(createContext(window));
  const fire = async (name: string, event: object = {}) => { for (const listener of listeners[name] ?? []) listener(event); await new Promise((done) => setTimeout(done, 5)); };
  return { sent, fire, window: window as any, element, seen, Element, settle: () => new Promise((done) => setTimeout(done, 5)) };
}
const types = (sent: { body: any }[]) => sent.map(({ body }) => `${body?.sequence}:${body?.type}:${body?.key ?? body?.path ?? ""}`);

describe("the page script", () => {
  it("does nothing on a page without a token", async () => { const { sent, settle } = page({ token: null }); await settle(); expect(sent).toEqual([]); });
  it("reports what the page declares, numbered, and only what the contract allows", async () => {
    const { sent, fire, window, element, seen, Element } = page();
    seen[0]([{ isIntersecting: true, target: element }]);
    await fire("click", { target: new Element({ "data-ewa-click": "copy_install" }) });
    await fire("copy", { target: new Element({ "data-ewa-copy": "copy_install" }) });
    await fire("click", { target: new Element({}) });
    await fire("ewa", { detail: { key: "copy_snippet" } });
    window.history.pushState(null, "", "/docs/start"); window.history.replaceState(null, "", "/docs/start");
    window.document.visibilityState = "hidden"; await fire("visibilitychange"); await fire("visibilitychange");
    expect(types(sent)).toEqual(["0:confirmed:", "1:custom:install_seen", "2:custom:copy_install", "3:custom:copy_install", "4:custom:copy_snippet", "5:confirmed:/docs/start", "6:left:"]);
    const rules = { customEvents: ["install_seen", "copy_install", "copy_snippet"].map((key) => ({ key })) };
    for (const { url, body } of sent) { expect(url).toBe("https://example.org/_a/report"); expect(readReport(JSON.stringify(body), rules)).not.toBeNull(); }
  });
  it("retries once with the same number when storage is down, and stays silent", async () => {
    const { sent, settle } = page({ answer: () => 503 }); await settle();
    expect(types(sent)).toEqual(["0:confirmed:", "0:confirmed:"]);
  });
  it("opts out", async () => { const { sent, fire, Element } = page(); await fire("click", { target: new Element({ "data-ewa-opt-out": "" }) }); expect(sent.at(-1)!.url).toBe("https://example.org/_a/opt-out"); });
});
