# 002 · Define funnels before measuring them

**Status:** Accepted, 22 December 2026

## Context

Without a visitor ID, the server can't look back and ask who did A and then B days later. The browser can carry its own progress, but only through steps it already knows.

## Decision

Funnels are declared in the versioned configuration file. A new step counts from the day it ships. Changing a funnel creates a new version, and versions are never merged.

## Consequences

Multi-day conversion works without storing who anyone is. Questions about past behaviour that nobody declared can't be answered. Changing a funnel takes a deployment and starts a new series.
