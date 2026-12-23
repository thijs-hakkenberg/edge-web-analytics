# 001 · Build a single-site engine in TypeScript on Cloudflare Workers

**Status:** Accepted, 22 December 2026

## Context

This is the buy-or-build record. Existing analytics engines force a choice between tracking people and losing funnels that take several days. They also treat the dashboard as the product, so agents get an API as an afterthought. None of them measures a conversion that happens in a terminal or on someone else's site.

We need an engine for one site that runs in one Cloudflare account with no servers to look after.

| Option | Strength | Weakness |
|---|---|---|
| Buy or host an existing engine | Works today | Stores a visitor ID or loses multi-day funnels; agents come second |
| Elixir service | Strong at many concurrent sites | Servers to run; more than one site needs |
| TypeScript on Workers | Runs where the page is served; nothing to operate | Tied to Cloudflare |

## Decision

We build the engine ourselves in TypeScript: two Workers and one storage object, serving one site per deployment. Multiple sites, session replay, heatmaps, advertising integrations and person-level histories are out of scope for version 1.

## Consequences

There is nothing to operate beyond a Cloudflare account. The engine depends on Cloudflare's products and limits. Elixir stays the option if one deployment must ever serve many sites, which would reopen this decision.
