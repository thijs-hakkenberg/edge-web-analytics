# 023 · Emit OpenTelemetry for the engine itself

**Status:** Superseded by ADR 031, 22 December 2026

## Context

The engine fails silently towards visitors (ADR 018), so it must be loud towards its maintainers.

## Decision

Collection, projection and queries emit OpenTelemetry traces and metrics under the service name `edge-web-analytics`. Spans carry no address, cookie value or visitor text.

## Consequences

Lost events, slow queries and refused reports are visible in any compatible backend. Telemetry costs a little on each request and has to be kept free of personal data.
