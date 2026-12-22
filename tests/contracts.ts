import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const read = (...path: string[]) => readFileSync(join(ROOT, ...path), "utf8");

const ajv = new Ajv2020({ strict: true, strictRequired: false, strictTypes: false, allErrors: true });
const compiled = new Map<string, ValidateFunction>();

/** The compiled contract of that name, from contracts/input or contracts/output. */
export function schema(name: string): ValidateFunction {
  const file = ["input", "output"].map((side) => join(ROOT, "contracts", side, `${name}.schema.json`)).find(existsSync);
  if (!file) throw new Error(`no contract named ${name}`);
  if (!compiled.has(name)) compiled.set(name, ajv.compile(JSON.parse(readFileSync(file, "utf8"))));
  return compiled.get(name)!;
}

export const schemaNames = () => ["input", "output"].flatMap((side) => readdirSync(join(ROOT, "contracts", side)))
  .filter((file) => file.endsWith(".schema.json")).map((file) => file.replace(".schema.json", ""));
