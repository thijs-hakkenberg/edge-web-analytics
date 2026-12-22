# 008 · Store events and counts in one Durable Object, with Basin as the archive

**Status:** Accepted, 22 December 2026

## Context

Counting needs three things in one place: refusing duplicates, updating totals and judging late page views.

| Option | Fit |
|---|---|
| Durable Object with SQLite | Does all three in one transaction; its alarms run the delayed check and the archiving |
| D1 | Simpler tools and a valid fallback; scheduled work needs a separate job |
| Workers Analytics Engine | Sampled, three months of history; fits widget view estimates only |
| Basin | Suits large scans, not live counts |

An object holds up to 10 GB and has a soft limit of 1,000 requests a second. At an assumed 400 bytes per event, 10 GB is about 25 million events.

## Decision

One Durable Object, created in the EU jurisdiction, keeps 90 days of events and all counts. An event and the counts it changes are written in one transaction. Older events go to Basin as Iceberg tables. The Collector forwards each widget host at most once an hour per location.

## Consequences

Counts are always consistent with the events behind them and can be rebuilt. One object is one thread, so it is the ceiling on write volume. That transaction also touches the counts of several bounded contexts: each context owns its tables and its rule, and the object only runs them together. Whether that coupling stays acceptable is an open question on the canvases.
