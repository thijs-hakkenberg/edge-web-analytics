import { existsSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { read, ROOT } from "../contracts.ts";

const contexts: string[] = parse(read("spec.manifest.yaml")).contexts.map((context: { id: string }) => context.id);

/** Edges of the context map between owned contexts, as "upstream -> downstream". */
export const edgesOf = (map: string) => new Set(
  [...map.matchAll(/^([a-z-]+) -> ([a-z-]+):/gm)].filter(([, a, b]) => contexts.includes(a!) && contexts.includes(b!)).map(([, a, b]) => `${a} -> ${b}`));

/** Why one import breaks the boundaries, or undefined when it doesn't. */
export function violation(file: string, specifier: string, edges: Set<string>): string | undefined {
  const importer = file.split("/")[1]!;
  if (!contexts.includes(importer) || !specifier.startsWith(".")) return undefined;
  const target = relative(ROOT, resolve(ROOT, dirname(file), specifier));
  const [top, imported] = target.split("/");
  if (top === "src" && (imported === importer || target === "src/kernel/index.ts")) return undefined;
  if (top !== "src" || !contexts.includes(imported!)) return `${file} imports ${target}, which belongs to no context`;
  if (target !== `src/${imported}/index.ts`) return `${file} reaches into ${target}; only src/${imported}/index.ts is public`;
  return edges.has(`${imported} -> ${importer}`) ? undefined : `${file} imports ${imported}, but the context map has no edge ${imported} -> ${importer}`;
}

const importsOf = (code: string) => [...code.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map(([, specifier]) => specifier!);

describe("bounded contexts", () => {
  const edges = edgesOf(read("contexts/context-map.d2"));
  const files = readdirSync(join(ROOT, "src"), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts")).map((f) => `src/${f}`);

  it("each have a folder, a public file and a feature folder", () => {
    for (const id of contexts) for (const path of [`src/${id}/index.ts`, `features/${id}`]) expect(existsSync(join(ROOT, path)), path).toBe(true);
    const folders = readdirSync(join(ROOT, "src"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    // The rest composes the contexts or, like the kernel, has no meaning of its own (ADR 028).
    expect(folders.sort()).toEqual([...contexts, "adapters", "generated", "kernel"].sort());
  });
  it("import each other only through index.ts and along the context map", () =>
    expect(files.flatMap((file) => importsOf(read(file)).map((specifier) => violation(file, specifier, edges))).filter(Boolean)).toEqual([]));
  it("share a kernel that depends on nothing", () =>
    expect(files.filter((file) => file.startsWith("src/kernel/")).flatMap((file) => importsOf(read(file))).filter((specifier) => !/^\.\/[a-z]+\.ts$/.test(specifier))).toEqual([]));
  it("have no circular dependency on the map", () => {
    const remaining = new Set(edges);
    for (let size = -1; size !== remaining.size;) {
      size = remaining.size;
      const targets = new Set([...remaining].map((edge) => edge.split(" -> ")[1]));
      for (const edge of remaining) if (!targets.has(edge.split(" -> ")[0])) remaining.delete(edge);
    }
    expect([...remaining]).toEqual([]);
  });
  it.each([
    ["src/reporting/x.ts", "../funnel-measurement/cohorts.ts", "only src/funnel-measurement/index.ts is public"],
    ["src/visitor-state/x.ts", "../reporting/index.ts", "no edge reporting -> visitor-state"],
    ["src/collection/deep/x.ts", "../../configuration.ts", "belongs to no context"],
    ["src/collection/x.ts", "../kernel/sql.ts", "belongs to no context"],
  ])("would notice %s importing %s", (file, specifier, message) => expect(violation(file, specifier, edges)).toContain(message));
});
