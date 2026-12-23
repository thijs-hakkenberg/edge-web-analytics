import type { AnalyticsConfig } from "../src/configuration.ts";

/** The reference configuration, for the fictional Example Project. */
export default {
  site: { origin: "https://example.org", homeCountry: "NL", basePath: "/_a" },
  sources: ["hn", "github", "mastodon", "press", "widget"],
  customEvents: [{ key: "install_seen" }, { key: "copy_install" }, { key: "copy_snippet" }],
  flags: [
    { code: "s", id: "read_security", on: "page_confirmed", path: "/security" },
    { code: "p", id: "pledged", on: "pledge_made" },
  ],
  landingGroups: { home: ["/"], docs: ["/docs/*"], install: ["/install"], campaign: ["/support"] },
  cohorts: ["source", "landing", "region", "engagement", "variant", "flag:read_security"],
  cohortPairs: [["source", "engagement"]],
  content: { "/docs/hosting/*": { topic: "hosting", intent: "evaluate", audience: "operator" } },
  experiment: { id: "install_headline", variants: ["a", "b"], goal: "adopt.copy_command", samplePerVariant: 500, ends: "2027-03-01" },
  funnels: {
    adopt: {
      code: "a", version: 1, steps: [
        { id: "visit", on: "page_confirmed" },
        { id: "install_section", on: "custom", key: "install_seen" },
        { id: "copy_command", on: "custom", key: "copy_install" },
        { id: "script_fetched", on: "install_fetched", linked: false },
        { id: "script_ran", on: "install_ran", linked: false },
      ],
    },
    host: {
      code: "h", version: 1, steps: [
        { id: "visit", on: "page_confirmed" },
        { id: "widget_page", on: "page_confirmed", path: "/widget" },
        { id: "copy_snippet", on: "custom", key: "copy_snippet" },
        { id: "site_live", on: "widget_host_seen", linked: false },
        { id: "live_30_days", on: "widget_host_seen", after: 30 },
      ],
    },
    fund: {
      code: "f", version: 1, steps: [
        { id: "visit", on: "page_confirmed" },
        { id: "campaign_page", on: "page_confirmed", path: "/support" },
        { id: "pledge", on: "pledge_made", optional: true },
        { id: "fundraiser_click", on: "fundraiser_clicked" },
        { id: "donated", on: "external_total", key: "donations", linked: false },
      ],
    },
  },
  install: {
    script: "/install.sh",
    downloads: "/dl",
    releaseBase: "https://downloads.example.org/releases",
    countedFiles: "-(?<platform>(?:linux|darwin)-[a-z0-9_]+)\\.tar\\.gz$",
    scriptTarget: "https://downloads.example.org/releases/latest/install.sh",
  },
  widget: { path: "/widget.svg", marker: "/.well-known/example-project" },
  redirects: { "/go/fundraiser": { to: "https://fundraiser.example.org/example-project", event: "fundraiser_clicked" } },
} satisfies AnalyticsConfig;
