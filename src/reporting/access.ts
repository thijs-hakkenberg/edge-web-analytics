import { DAY, rows, seal, type Sql, timeOf, unseal } from "../kernel/index.ts";

export interface Agent { name: string; /** A public token gets answers fit for publication: small groups are hidden. */ forPublic: boolean }

const LONGEST = 31 * DAY;
const NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$/;

/** A read-only token for one agent. It lives at most 31 days. */
export function issueAccess(key: string, agent: Agent, now: number, lifetime = DAY): Promise<string> {
  if (!NAME.test(agent.name)) throw new Error("An agent's name has 1 to 64 letters, digits, spaces, dots, dashes or underscores");
  if (!(lifetime > 0 && lifetime <= LONGEST)) throw new Error("A token lives at most 31 days");
  return seal(key, { kind: "access", agent: agent.name, public: agent.forPublic, issued: now, expires: now + lifetime });
}

export async function agentOf(key: string, headers: Headers, now: number): Promise<Agent | null> {
  if (!key) { console.error("AGENT_KEY is missing, so nobody has access"); return null; }
  const token = /^Bearer ([A-Za-z0-9_.-]+)$/.exec(headers.get("authorization") ?? "")?.[1];
  const value = token && ((await unseal(key, token)) as { kind?: string; agent: string; public: boolean; issued: number; expires: number } | undefined);
  if (!value || value.kind !== "access" || value.expires <= now || value.expires - value.issued > LONGEST) return null;
  return { name: value.agent, forPublic: value.public === true };
}

export const logQuery = (sql: Sql, agent: string, tool: string, now: number) => { sql.exec("INSERT INTO query_log (at, agent, tool) VALUES (?, ?, ?)", timeOf(now), agent, tool); };
export const readQueryLog = (sql: Sql, limit = 100) => rows<{ at: string; agent: string; tool: string }>(sql, "SELECT at, agent, tool FROM query_log ORDER BY rowid DESC LIMIT ?", limit).reverse();
