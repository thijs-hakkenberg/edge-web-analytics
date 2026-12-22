// Installs the packed package in an empty project and uses it as a stranger
// would: types, a Worker bundle, and the command line. Publishes nothing.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url))), home = mkdtempSync(join(tmpdir(), "ewa-"));
const run = (command, args, cwd = home, env = {}) => execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...env } });
const bin = (name) => join(root, "node_modules/.bin", name);
const expect = (holds, what) => { if (!holds) throw new Error(what); console.log(`ok  ${what}`); };

try {
  run("pnpm", ["pack", "--pack-destination", home], root);
  const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const packed = join(home, `edge-web-analytics-${version}.tgz`);
  const files = run("tar", ["tzf", packed]).split("\n").filter(Boolean);
  expect(files.every((file) => /^package\/(dist|contracts|docs\/implementation-guide\.md|README\.md|LICENSE|CHANGELOG\.md|SECURITY\.md|package\.json)/.test(file)), `the package holds ${files.length} files, all meant for users`);

  writeFileSync(join(home, "package.json"), JSON.stringify({ name: "stranger", private: true, type: "module" }));
  run("pnpm", ["add", "--ignore-scripts", packed]);
  expect(!Object.keys(JSON.parse(readFileSync(join(home, "node_modules/edge-web-analytics/package.json"), "utf8")).dependencies ?? {}).length, "it has no runtime dependencies");
  cpSync(join(root, "examples/demo"), join(home, "demo"), { recursive: true });
  const config = readFileSync(join(root, "examples/analytics.config.ts"), "utf8").replace("../src/configuration.ts", "edge-web-analytics/config");
  writeFileSync(join(home, "analytics.config.ts"), config);
  writeFileSync(join(home, "tsconfig.json"), JSON.stringify({ compilerOptions: { target: "ES2024", lib: ["ES2024"], module: "ESNext", moduleResolution: "Bundler", strict: true, noEmit: true, allowImportingTsExtensions: true, skipLibCheck: false, types: [join(root, "node_modules/@cloudflare/workers-types")] }, include: ["demo/worker.ts"] }));
  run(bin("tsc"), ["-p", "."]);
  expect(true, "a strict TypeScript project accepts its types");
  run(bin("wrangler"), ["deploy", "--dry-run", "--outdir", join(home, "out"), "-c", "demo/wrangler.jsonc"]);
  expect(readFileSync(join(home, "out/worker.js"), "utf8").includes("vs_off"), "Wrangler bundles a Worker with it");

  const cli = (args, env) => run(join(home, "node_modules/.bin/edge-web-analytics"), args, home, env);
  expect(cli(["check", "analytics.config.ts"]).includes("valid"), "check accepts the example");
  writeFileSync(join(home, "bad.config.ts"), config.replace('key: "install_seen" }', 'key: "nope" }'));
  let refused = "";
  try { cli(["check", "bad.config.ts"]); } catch (error) { refused = error.stderr; }
  expect(/customEvents doesn't declare/.test(refused), "check refuses a broken one and says why");
  expect(/^[\w-]+\.[\w-]+$/.test(cli(["token", "--agent", "reporter"], { AGENT_KEY: cli(["key"]).trim() }).trim()), "token and key work together");
} catch (error) {
  console.error(error.stdout ?? "", error.stderr ?? "", error.message);
  process.exitCode = 1;
} finally {
  rmSync(home, { recursive: true, force: true });
}
