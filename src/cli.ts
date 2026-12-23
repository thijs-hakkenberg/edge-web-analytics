#!/usr/bin/env node
// For maintainers: check a configuration before it ships, and give an agent access.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { problemsIn } from "./configuration.ts";
import { HOUR } from "./kernel/index.ts";
import { issueAccess } from "./reporting/access.ts";
import { VERSION } from "./version.ts";

const USAGE = `edge-web-analytics ${VERSION}

  check <analytics.config.ts>             Says what is wrong with a configuration
  token --agent <name> [--hours 24] [--public]
                                          Prints a read-only access token, signed with
                                          AGENT_KEY from the environment. With --public,
                                          small groups are hidden from its answers.
  key                                     Prints a new random key for a secret
`;

const fail = (message: string): never => { console.error(message); process.exit(1); };

const [command, ...rest] = process.argv.slice(2);
if (command === "check") {
  const file = rest[0] ?? fail(USAGE);
  let config;
  try { ({ default: config } = await import(pathToFileURL(resolve(file)).href)); } catch (error) { fail((error as Error).message); }
  const problems = config ? problemsIn(config) : ["the file has no default export"];
  if (problems.length) fail(problems.map((problem) => `- ${problem}`).join("\n"));
  console.log("The configuration is valid");
} else if (command === "token") {
  const { values } = parseArgs({ args: rest, options: { agent: { type: "string" }, hours: { type: "string", default: "24" }, public: { type: "boolean", default: false } } });
  const key = process.env.AGENT_KEY ?? fail("Set AGENT_KEY to the Query Worker's secret");
  try { console.log(await issueAccess(key, { name: values.agent ?? fail(USAGE), forPublic: values.public }, Date.now(), Number(values.hours) * HOUR)); } catch (error) { fail((error as Error).message); }
} else if (command === "key") {
  console.log(Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url"));
} else {
  console.log(USAGE);
  process.exitCode = command && !["help", "--help"].includes(command) ? 1 : 0;
}
