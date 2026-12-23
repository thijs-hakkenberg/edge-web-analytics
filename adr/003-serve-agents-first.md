# 003 · Serve agents first and keep dashboards separate

**Status:** Accepted, 22 December 2026

## Context

The people who run campaigns increasingly do so through agents. An agent that reads a dashboard guesses at definitions; one that writes SQL invents its own.

## Decision

The product is a catalogue of defined metrics, offered through MCP and an HTTP API. Both call the same catalogue, so they can't disagree. Dashboards are clients of the catalogue and no part of the engine.

## Consequences

Every number an agent repeats has one definition. People depend on an agent or on one of the fixed views (ADR 024) to see anything.
