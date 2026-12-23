# 012 · Use Cloudflare Web Analytics for page speed and cross-checks only

**Status:** Accepted, 22 December 2026

## Context

A new engine's counts need something to be compared with. Core Web Vitals are already measured well elsewhere.

## Decision

Cloudflare Web Analytics, or an analytics tool the site already runs, serves as the baseline during calibration. Core Web Vitals are read from Cloudflare rather than measured again. Its numbers are never mixed into the engine's own.

## Consequences

A second script runs on the page. Large gaps between the two must be explained before the engine's numbers are relied on.
