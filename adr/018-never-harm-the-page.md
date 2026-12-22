# 018 · Never let collection harm the page

**Status:** Accepted, 22 December 2026

## Context

The engine stands in front of every page. A fault in it could take the site down for the sake of a statistic.

## Decision

The page always wins. The Collector passes the origin's response through, records after the response is sent, and serves the page unchanged when anything of its own fails. The script fails silently. Provisional targets, to be confirmed in calibration: 5 ms or less added at the 95th percentile, and a script of 1.5 KB or less compressed.

## Consequences

Events are lost when storage is down, and `get_data_health` must show the gap. Failures have to be found through telemetry, because no visitor will notice one.
