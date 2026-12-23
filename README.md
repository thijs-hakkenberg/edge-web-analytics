# Edge Web Analytics

Web analytics for one site, running entirely on Cloudflare. It measures funnels you define beforehand, over several weeks, without a visitor ID. Its main users are agents, which ask questions through MCP and get numbers with a definition, a period and a stated confidence.

> **Status: built, not yet proven.** Version 0.1.0 passes its scenarios in Cloudflare's local runtime. It hasn't run on a live site yet, its numbers haven't been compared with another tool's, and it isn't on npm. The [plan](docs/implementation-plan.md#what-is-left) lists what is left.

## Use it

```ts
import { createAnalytics } from "edge-web-analytics";
import { r2Archive } from "edge-web-analytics/adapters";
import config from "./analytics.config.ts";

const analytics = createAnalytics({
  config,                                             // what to measure
  adapters: (env) => ({ archive: r2Archive(env.EVENTS) }), // how to reach the outside; all optional
});
export class SiteObject extends analytics.SiteObject {}
export default analytics.collector;
```

The [implementation guide](docs/implementation-guide.md) goes from here to a running site. To see it work first, clone this repository and run `pnpm install && pnpm demo`.

## What it does

- Report unique visitors and conversions over several days without storing a visitor ID, IP address or fingerprint.
- Measure conversions outside the browser: an install in a terminal, a widget on someone else's site, a click to a fundraiser.
- Answer agents through MCP and HTTP from one catalogue of metrics.
- Run in one Cloudflare account with no servers.
- Leave everything that differs per site to a configuration file. See the [example](examples/analytics.config.ts).

Out of scope for version 1: several sites per deployment, session replay, heatmaps, advertising integrations, person-level histories, and funnels defined after the fact.

## How it works

The browser carries its own progress in one small cookie. The server reads it, counts what is new and forgets it. A Worker in front of the site gives each page a signed token, which the page's script returns; that joins what the server saw with what a real browser confirmed. One Durable Object stores events and counts together. A second Worker answers questions.

## Find your way

| Question | Read |
|---|---|
| Why is it like this? | [Decision records](adr/README.md) |
| What must it do? | [Features](features/) |
| Where are the boundaries? | [Context map](contexts/context-map.d2) and a canvas for each context in [contexts/](contexts/) |
| How do I talk to it? | [Contracts](contracts/README.md) |
| What is built, and what is left? | [Implementation plan](docs/implementation-plan.md) |
| How do I deploy it? | [Implementation guide](docs/implementation-guide.md) |

The repository follows the [Black Box Specification Standard](https://github.com/thijs-hakkenberg/claude-plugin-blackbox-spec), checked in CI.

## Contribute

You need Node 24 and pnpm.

```
pnpm install
pnpm typecheck && pnpm test && pnpm bdd && pnpm test:package
```

[CLAUDE.md](CLAUDE.md) describes the order of work, for people and agents alike: scenario first, then a failing test, then code.

Report a vulnerability as [SECURITY.md](SECURITY.md) describes.

If you also work on a private deployment, list its names in `.git/info/denylist` and run `git config core.hooksPath .githooks`. Commits containing them are then refused.

## License

MIT
