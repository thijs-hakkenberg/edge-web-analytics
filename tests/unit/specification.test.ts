import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { read, ROOT } from "../contracts.ts";

const files = readdirSync(join(ROOT, "features"), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".feature"));
const scenarios = files.flatMap((file) => [...read("features", file).matchAll(/^\s*(@.+)\n\s*Scenario(?: Outline)?: (.+)$/gm)].map(([, tags, title]) => ({ file, title: title!, tags: tags!.trim().split(/\s+/) })));
const titles = files.flatMap((file) => [...read("features", file).matchAll(/Scenario(?: Outline)?: (.+)$/gm)].map(([, title]) => title!));
const plan = read("docs/implementation-plan.md");

describe("scenarios", () => {
  it("each carry a requirement, a priority and a slice", () => {
    expect(scenarios.map((s) => s.title)).toEqual(titles);
    for (const { title, tags } of scenarios)
      for (const kind of [/^@R\d+$/, /^@P[012]$/, /^@(slice-\d+|later)$/]) expect(tags.filter((t) => kind.test(t)).length, `${title}: ${kind}`).toBeGreaterThan(0);
  });
  it("have titles that are unique, so that one can be named", () => expect(new Set(titles).size).toBe(titles.length));
  it("cover every requirement", () => {
    const covered = new Set(scenarios.flatMap((s) => s.tags));
    for (let n = 1; n <= 18; n++) expect(covered, `R${n}`).toContain(`@R${n}`);
  });
});

describe("implementation plan", () => {
  it("has a section for every slice the scenarios name, and every requirement", () => {
    for (const slice of new Set(scenarios.flatMap((s) => s.tags).filter((t) => t.startsWith("@slice-")))) expect(plan).toContain(`## Slice ${slice.slice(7)} `);
    for (let n = 1; n <= 18; n++) expect(plan).toMatch(new RegExp(`\\bR${n}\\b`));
  });
});

describe("decision records", () => {
  const records = readdirSync(join(ROOT, "adr")).filter((f) => f !== "README.md");
  it("are all in the index", () => { for (const file of records) expect(read("adr/README.md")).toContain(file); });
  it("exist wherever a document cites one", () => {
    const numbers = new Set(records.map((f) => f.slice(0, 3)));
    const documents = [...records.map((f) => `adr/${f}`), ...readdirSync(join(ROOT, "contexts")).map((f) => `contexts/${f}`), "docs/implementation-plan.md", "docs/implementation-guide.md", "README.md", "CLAUDE.md"];
    for (const file of documents) for (const [, n] of read(file).matchAll(/\bADRs? (\d{3})\b/g)) expect(numbers, `${file} cites ${n}`).toContain(n);
  });
});
