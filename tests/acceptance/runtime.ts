// Starts the simulation once per run, in the runtime that Cloudflare uses.
import { AfterAll } from "@cucumber/cucumber";
import { createTestHarness } from "wrangler";
import { ROOT } from "../contracts.ts";

export const AGENT_KEY = "agent-key-for-tests-only-0123456789";
let running: Promise<ReturnType<typeof createTestHarness>> | undefined;

async function start() {
  const server = createTestHarness({ workers: [{ configPath: `${ROOT}/tests/simulation/wrangler.jsonc` }] });
  await server.listen();
  return server;
}
export const runtime = () => (running ??= start());
AfterAll(async () => { await (await running)?.close(); });
