# 028 · Ship the engine as an npm package and inject what differs

**Status:** Accepted, 22 December 2026

## Context

The engine must be usable by a site without copying or forking it, and its first deployments should not leave traces in it (ADR 027).

| Option | Fit |
|---|---|
| A template repository to clone | Easy start; every deployment drifts and misses fixes |
| A deployed service with settings | Contradicts one deployment per site (ADR 001) |
| An npm package with configuration and adapters passed in | Versioned upgrades; the site's repository holds only what is its own |

## Decision

The package is `edge-web-analytics`. A site's Worker is a few lines: `createAnalytics({ config, adapters })` returns the Collector, the Query Worker and the storage object's class. Configuration says *what* to measure. Adapters say *how to reach* the outside: the origin, the archive, other services' totals, agents' access, rate limits, the clock and tracing. Every adapter has a default, so none is required.

The package has no runtime dependencies. Contracts are compiled into it at build time, so that a schema and the code that checks it can't differ.

A small shared kernel in `src/kernel/` holds calendar, path, signing and SQL helpers that have no meaning of their own. Every context may import it, and it imports nothing.

## Consequences

A site upgrades by raising a version number. The adapter interfaces are public API and follow semantic versioning. The acceptance scenarios use the same injection as a deployment does, so it is always tested.
