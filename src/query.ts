// The Query Worker. MCP and HTTP go through the same function, so they can't disagree.
import { type AdaptersOf, type AnalyticsEnv, resolveAdapters } from "./adapters.ts";
import { agentOf, type Ask, handleMcp, listMetrics, readToolRequest, TOOLS } from "./reporting/index.ts";
import { VERSION } from "./version.ts";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

export function createQueryWorker<Env extends AnalyticsEnv>(adaptersOf?: AdaptersOf<Env>) {
  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      const adapters = resolveAdapters(env, adaptersOf), { pathname } = new URL(request.url);
      const agent = adapters.authenticate ? await adapters.authenticate(request) : await agentOf(env.AGENT_KEY ?? "", request.headers, adapters.now());
      if (!agent) return json({ error: "Access needs a valid token" }, 401, { "www-authenticate": "Bearer" });

      const ask: Ask = (asked) => {
        const tool = TOOLS.some(({ name }) => name === asked.tool) ? asked.tool : "unknown";
        return adapters.trace(`query.${tool}`, {}, async (): ReturnType<Ask> => {
          // Logged first: a question that can't be logged isn't answered.
          await adapters.site().log(agent, tool);
          const known = readToolRequest(asked);
          if (!known) return { ok: false, message: `The arguments don't fit ${tool}. Allowed: ${JSON.stringify(TOOLS.find(({ name }) => name === tool)?.inputSchema ?? TOOLS.map(({ name }) => name))}` };
          return known.tool === "list_metrics" ? { ok: true, answer: listMetrics() } : adapters.site().answer(known, agent);
        });
      };

      if (pathname === "/mcp") return handleMcp(request, ask, VERSION);
      const tool = /^\/api\/v1\/([a-z_]+)$/.exec(pathname)?.[1];
      if (!tool || !TOOLS.some(({ name }) => name === tool)) return json({ error: `Unknown address. Allowed: /mcp, ${TOOLS.map(({ name }) => `/api/v1/${name}`).join(", ")}` }, 404);
      if (request.method !== "POST") return json({ error: "Allowed: POST" }, 405, { allow: "POST" });
      let body: unknown;
      try { body = JSON.parse((await request.text()) || "{}"); } catch { return json({ error: "The body isn't JSON. Allowed: the tool's arguments as an object." }, 400); }
      const given = await ask({ tool, arguments: body });
      return given.ok ? json(given.answer) : json({ error: given.message }, 400);
    },
  };
}
