# Decision records

Each decision has one record. A record is not rewritten when a decision changes; a new one supersedes it.

| ADR | Decision |
|---|---|
| [001](001-build-the-engine-on-cloudflare-workers.md) | Build a single-site engine in TypeScript on Cloudflare Workers |
| [002](002-define-funnels-upfront.md) | Define funnels before measuring them |
| [003](003-serve-agents-first.md) | Serve agents first and keep dashboards separate |
| [004](004-use-three-short-funnels.md) | Use three short funnels: Adopt, Host and Fund |
| [005](005-keep-visitor-state-in-the-browser.md) | Keep visitor state in the browser and store no visitor ID |
| [006](006-do-not-build-sessions.md) | Don't build sessions |
| [007](007-join-server-and-script-with-a-signed-token.md) | Join server and script data through a signed page view token |
| [008](008-store-events-and-counts-in-one-durable-object.md) | Store events and counts in one Durable Object, with Basin as the archive |
| [009](009-measure-installs-without-telemetry-in-the-installer.md) | Measure installs without telemetry in the installer |
| [010](010-count-widget-hosts-and-verify-them-separately.md) | Count widget host names and verify them separately |
| [011](011-offer-read-only-tools.md) | Offer read-only tools and change definitions through review |
| [012](012-use-cloudflare-web-analytics-for-cross-checks.md) | Use Cloudflare Web Analytics for page speed and cross-checks only |
| [013](013-declare-cohorts-and-count-attributes-separately.md) | Declare cohorts upfront and count each attribute separately |
| [014](014-do-not-link-page-views-with-a-tab-id.md) | Don't link page views with a tab ID |
| [015](015-record-events-as-immutable-facts.md) | Record events as immutable facts with an idempotency key |
| [016](016-keep-confidence-classes-apart.md) | Keep confidence classes apart |
| [017](017-keep-as-little-as-possible.md) | Keep as little as possible, and honour a refusal |
| [018](018-never-harm-the-page.md) | Never let collection harm the page |
| [019](019-answer-in-one-envelope.md) | Answer every question in one envelope |
| [020](020-measure-weekly-retention-by-entry-week.md) | Measure weekly retention by entry week |
| [021](021-run-one-declared-experiment-at-a-time.md) | Run one declared experiment at a time |
| [022](022-tag-content-not-people.md) | Tag content, not people |
| [023](023-emit-opentelemetry.md) | Emit OpenTelemetry for the engine itself. Superseded by 031 |
| [024](024-offer-fixed-views-through-a2ui.md) | Offer fixed views through A2UI |
| [025](025-make-bounded-contexts-real-modules.md) | Make the bounded contexts real modules |
| [026](026-specify-behaviour-first-and-build-test-first.md) | Specify behaviour first and build test first |
| [027](027-keep-deployments-out-of-the-core.md) | Keep every deployment out of the core |
| [028](028-ship-as-an-npm-package-with-injected-adapters.md) | Ship the engine as an npm package and inject what differs |
| [029](029-remember-an-opt-out-with-a-cookie-that-is-the-same-for-everyone.md) | Remember an opt-out with a cookie that is the same for everyone |
| [030](030-learn-of-clicks-and-pledges-from-the-passing-response.md) | Learn of clicks and pledges from responses that pass through |
| [031](031-trace-through-the-platform-and-export-no-metrics.md) | Trace through the platform and export no metrics |
