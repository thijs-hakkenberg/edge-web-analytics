# 006 · Don't build sessions

**Status:** Accepted, 22 December 2026

## Context

A session groups events by person over time, which needs an identifier the engine doesn't have.

## Decision

A visit is a confirmed page view that arrives from another site or without a referrer. The server never groups events by person. Engagement is reported per page view.

## Consequences

Bounce rate and session duration are not offered. Someone who returns to an open tab doesn't start a visit, and someone who types an address halfway through does.
