# 027 · Keep every deployment out of the core

**Status:** Accepted, 22 December 2026

## Context

The engine is open source and meant for reuse. Names, addresses and campaigns of one site creep into code and examples easily.

## Decision

Whatever differs per site is configuration: funnels, sources, cohorts, content tags, paths and redirect targets. Examples use the fictional Example Project on `example.org`. Plans for a particular deployment stay outside version control, in `docs/local/`.

## Consequences

Another project can deploy the engine without editing it. Some event names, such as `pledge_made`, still assume a certain kind of project; a site that doesn't need them leaves them out.
