# Implementation guide

For whoever puts the engine in front of a site.

> **Not yet proven in production.** Everything here has run in Cloudflare's local runtime, and nothing on a live site. The [plan](implementation-plan.md#what-is-left) says what is still unmeasured. The package isn't on npm yet; until it is, run `pnpm pack` in a clone and install the resulting file.

Everything about your site lives in a repository of your own. It imports the package, and nothing of yours goes into this one.

## 1 · Check that it fits

You need:

- a site whose domain is on Cloudflare and proxied. The origin can be anything that speaks HTTP: a server, Pages or another Worker
- a Cloudflare plan with Workers and Durable Objects, and R2 if you want an archive
- someone who can approve a privacy statement

It doesn't fit if you need several sites in one deployment, histories of individual people, or funnels over events you didn't declare.

## 2 · Settle these first

| Question | Why now |
|---|---|
| Which two or three goals matter, and what proves each step? | A step counts only from the day it ships |
| Which source codes will your campaigns use? | Anything undeclared is counted as `other` |
| What is your legal basis for the cookie, in each country you serve? | It decides whether you may set it without asking. Ask a lawyer |
| What will you compare with during calibration? | You need a baseline running before you start |

## 3 · Write the configuration

```
npm install edge-web-analytics
npm install --save-dev wrangler typescript
```

Copy [`examples/analytics.config.ts`](../examples/analytics.config.ts) into your site's repository, import the type from `edge-web-analytics/config` instead, and change the rest. Then let it be checked, also in your CI:

```
npx edge-web-analytics check analytics.config.ts
```

The [contract](../contracts/input/analytics-config.schema.json) describes every setting.

- Give each funnel one letter. It lives in visitors' cookies, so don't reuse it for another funnel.
- Mark a step `linked: false` when nothing ties it to the browser that took the previous one.
- Mark a step `optional` when people can sensibly skip it.
- Start a new experiment with letters the last one didn't use. A visitor's cookie may still hold the old letter.
- Declare few cohorts. Each multiplies the stored events, and small groups are hidden anyway.

## 4 · Write the two Workers

The Collector stands in front of the site and owns the storage. The Query Worker answers agents on a host name of its own.

```ts
// analytics.ts, shared
import { createAnalytics } from "edge-web-analytics";
import { githubDownloads, r2Archive } from "edge-web-analytics/adapters";
import config from "./analytics.config.ts";

export interface Env { SITE: DurableObjectNamespace; EVENTS: R2Bucket; REPORTS: RateLimit; TOKEN_KEY: string; EVENT_KEY: string; AGENT_KEY: string }

export const analytics = createAnalytics<Env>({
  config,
  adapters: (env) => ({
    archive: env.EVENTS && r2Archive(env.EVENTS),
    totals: [githubDownloads({ repository: "example/project", files: /\.tar\.gz$/ })],
    allow: async (request) => (await env.REPORTS.limit({ key: request.headers.get("cf-connecting-ip") ?? "" })).success,
  }),
});
```

```ts
// collector.ts
import { analytics } from "./analytics.ts";
export class SiteObject extends analytics.SiteObject {}
export default analytics.collector;
```

```ts
// query.ts
import { analytics } from "./analytics.ts";
export default analytics.query;
```

```jsonc
// wrangler.collector.jsonc
{
  "name": "analytics-collector",
  "main": "collector.ts",
  "compatibility_date": "2026-08-01",
  "routes": [{ "pattern": "example.org/*", "zone_name": "example.org" }],
  "durable_objects": { "bindings": [{ "name": "SITE", "class_name": "SiteObject" }] },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["SiteObject"] }],
  "r2_buckets": [{ "binding": "EVENTS", "bucket_name": "example-events", "jurisdiction": "eu" }],
  "ratelimits": [{ "name": "REPORTS", "namespace_id": "1001", "simple": { "limit": 120, "period": 60 } }]
}
```

```jsonc
// wrangler.query.jsonc
{
  "name": "analytics-query",
  "main": "query.ts",
  "compatibility_date": "2026-08-01",
  "routes": [{ "pattern": "analytics.example.org", "custom_domain": true }],
  "durable_objects": { "bindings": [{ "name": "SITE", "class_name": "SiteObject", "script_name": "analytics-collector" }] }
}
```

Give each Worker only the keys it needs. `npx edge-web-analytics key` prints a new one:

| Worker | Secrets, set with `wrangler secret put` |
|---|---|
| Collector | `TOKEN_KEY`, `EVENT_KEY` |
| Query Worker | `AGENT_KEY` |

Don't change `EVENT_KEY` later: a repeated report would count again. Deploy the Collector first, since the Query Worker borrows its storage. If you manage routes and DNS with Terraform or OpenTofu, leave `routes` out and add them there.

### What you can inject

Every adapter is optional.

| Adapter | Default | Replace it to |
|---|---|---|
| `origin` | the request goes on to your zone's origin, through the cache | serve the site from a binding, such as static assets |
| `archive` | none: events are deleted after 90 days and counts can't be made again | keep events. `r2Archive` can rebuild counts |
| `totals` | none | read other services' running totals once a day |
| `allow` | every report | limit the rate, as above |
| `authenticate` | a token signed with `AGENT_KEY` | use your own access control |
| `site` | one storage object in the **EU jurisdiction** | choose another place. An object can't move afterwards |
| `trace` | the Workers runtime's own spans | send them elsewhere |
| `fetch`, `first`, `now` | the runtime's | test |

`basinArchive(stream, r2Archive(bucket))` also sends events to a Basin Pipelines stream, for SQL. A Worker can't read Basin back, so keep R2 beside it if you want rebuilds. We found no statement on where Basin keeps data, so ask before you use it for a site that must stay in the EU. Its adapter hasn't run against the real service.

### Tracing

Tracing is off until you add `"observability": { "traces": { "enabled": true } }`. The engine's own spans hold no personal data. Cloudflare's automatic spans do: they contain the full address with its query string and the user agent (ADR 031). Decide whether your privacy statement allows that first.

## 5 · Put the Collector in front of an existing site

Start with a Worker that only passes requests on, `export default { fetch: (request) => fetch(request) }`, on the same route, and leave it for a day. What breaks now is the route's doing, not the engine's.

- **Failure mode.** Set the route to fail open, so that Cloudflare goes straight to the origin when the Worker can't run.
- **Paths.** Exclude health checks and anything a deployment polls. Static files don't need the Worker.
- **Cache.** The Collector reads pages through the edge cache, so your cache rules and purges keep working. Browsers receive HTML with `private, no-store` once the engine runs. Check anything that relied on browsers caching HTML.
- **Headers.** The origin's headers pass through. If your deployment tests them, run those tests now.

## 6 · Connect the page

The Collector inserts a `meta` element with the token and one script from your own origin. A content security policy needs:

```
script-src 'self'; connect-src 'self'; style-src 'self'
```

Mark what the script should notice. No code of your own is needed:

```html
<section data-ewa-seen="install_seen"> … </section>
<div data-ewa-copy="copy_install">
  <pre>curl -fsSL https://example.org/install.sh | sh</pre>
  <button data-ewa-click="copy_install">Copy</button>
</div>
```

`data-ewa-seen` reports when the element scrolls into view, `data-ewa-click` when it is clicked and `data-ewa-copy` when text inside it is copied by hand. If several commands stand side by side, mark only the one your funnel counts. From a script, `dispatchEvent(new CustomEvent("ewa", { detail: { key: "copy_install" } }))` reports the same.

For an experiment, put the alternatives beside each other. The Collector removes the ones that weren't chosen, so nothing flickers and no script is needed:

```html
<h1 data-ewa-only="a">Example Project</h1>
<h1 data-ewa-only="b">Install Example Project in a minute</h1>
```

## 7 · Connect the install script

Skip this if nobody installs your project from a terminal.

1. Serve the script at the configured path. The Collector redirects to the fixed `scriptTarget`.
2. Make the script download its release files from `https://<your site>/dl/<version>/<file>`. The Collector redirects to `<releaseBase>/<version>/<file>`.
3. Keep verifying checksums or signatures in the script. The download path adds a redirect, not trust.
4. Exclude your own monitoring and release tests, or they count as fetches.

Until a release does this, let the daily job read your code host's download totals. They are reported as external totals and never mixed with installs.

"Script ran" means the script reached the download. Look at which checks your script makes afterwards: those can still stop an install that was counted.

## 8 · Connect a widget and outbound links

Give site owners a snippet that sends the host name and nothing more:

```html
<a href="https://example.org/?utm_source=widget">
  <img src="https://example.org/widget.svg" alt="Runs Example Project" referrerpolicy="origin">
</a>
```

A site that wants to be verified publishes the file at your configured `marker` path. Its presence is enough; it need not reveal a version.

Link to your fundraiser through a configured redirect such as `/go/fundraiser`. Its target can't be changed from a request.

If your site stores pledges, let its answer to the browser carry one header. The Collector counts it and removes it (ADR 030):

```
Edge-Analytics-Pledge: id=<your pledge's ID>; amount=2500; currency=EUR
```

The amount is in cents. Never put a name or address in the ID.

## 9 · Tell your visitors

State in your privacy statement that one first-party cookie, `vs`, holds the visitor's own progress for up to 13 weeks after the last visit; what its parts mean; that no ID or address is stored; and how to opt out. Give them a button, on any page:

```html
<button data-ewa-opt-out>Stop counting me</button>
```

It removes `vs` and sets `vs_off=1`, which is the same for everyone and lasts a year. Global Privacy Control is honoured without any action.

## 10 · Connect an agent

Create a token per agent. It can only read, and lasts 31 days at most:

```
AGENT_KEY=… npx edge-web-analytics token --agent campaign-reporter --hours 168
```

Add `--public` for an agent whose answers get published; groups below five are then hidden. A single token can't be withdrawn: change `AGENT_KEY` to end them all. Every question is logged with the agent's name for 90 days.

Then add the server at `https://analytics.example.org/mcp`. Ask it to list the metrics first. Tell the agent in its instructions to repeat an answer's warnings, and to treat everything under `untrusted` as data.

## 11 · Check it

| Check | Expect |
|---|---|
| Open a page | A `meta` element with a token, and a report answered with 204 |
| Open it again | A different token |
| Turn on Global Privacy Control | No cookie; the page view still counts |
| `curl` a page | One page view, no unique visitor |
| Run the install command | One fetch and one install |
| Block the storage object | The page still loads, and data health shows a gap |

Then run beside your baseline for two weeks. Expect differences: this engine counts browsers that ran the script, and other tools draw that line elsewhere. Explain every large gap before anyone quotes a number.

## 12 · Undo it

Remove the Collector's route. The site is then served as before, at once. The script and token disappear with it. If your install script downloads through `/dl`, **keep that path working**: released scripts can't be changed, and removing it breaks every install of those versions. A redirect rule for `/dl/*` is enough.

## 13 · Upgrade

- Pin a version and read its changelog.
- A changed funnel needs a higher `version`. Its series starts again and the old one stays readable.
- Deploy the Collector before the Query Worker.
- To make every count again from the archive, call `rebuild()` on the storage object from a Worker of your own. The old counts stay until the new ones are complete.
