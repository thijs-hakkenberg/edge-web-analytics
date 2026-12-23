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
          miniflare: {
            compatibilityDate: "2026-08-01",
            durableObjects: { SITE: { className: "SiteObject", useSQLite: true } },
            bindings: { TOKEN_KEY: "token-key-for-tests-only-0123456789", EVENT_KEY: "event-key-for-tests-only-0123456789", AGENT_KEY: "agent-key-for-tests-only-0123456789" },
          },
        })],
        test: { name: "workers", include: ["tests/workers/**/*.test.ts"] },
      },
    ],
  },
});
