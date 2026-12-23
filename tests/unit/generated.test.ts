import { gzipSync } from "node:zlib";
import { expect, it } from "vitest";
import { generate } from "../../scripts/generate.mjs";
import { PAGE_SCRIPT } from "../../src/collection/index.ts";
import { read } from "../contracts.ts";

it("is what its sources generate", async () => {
  for (const [path, text] of Object.entries(await generate())) expect(read(path) === text, `${path} is out of date: run pnpm generate`).toBe(true);
});
it("keeps the page script within 1.5 KB compressed", () => expect(gzipSync(PAGE_SCRIPT).length).toBeLessThanOrEqual(1536));
