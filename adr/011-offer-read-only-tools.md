# 011 · Offer read-only tools and change definitions through review

**Status:** Accepted, 22 December 2026

## Context

An agent reads text that visitors control, such as referrers. An agent that can also change what is measured can be talked into doing so.

## Decision

Version 1 has no tool that writes. An agent that wants a new funnel, source or cohort proposes a change to the configuration file, and a maintainer reviews it.

## Consequences

Definitions stay versioned and attributable, and a manipulated agent can do little. Every new funnel takes a deployment.
