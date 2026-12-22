import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", include: ["tests/unit/**/*.test.ts", "src/**/*.test.ts"] } },
      {
        // Storage and Worker code runs in the real runtime, not against a mock.
        plugins: [cloudflareTest({
          main: "./tests/workers/harness.ts",
          miniflare: { compatibilityDate: "2026-12-01", durableObjects: { STORAGE: { className: "StorageHarness", useSQLite: true } } },
        })],
        test: { name: "workers", include: ["tests/workers/**/*.test.ts"] },
      },
    ],
  },
});
