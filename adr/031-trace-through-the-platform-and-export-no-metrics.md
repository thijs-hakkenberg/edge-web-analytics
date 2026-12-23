# 031 · Trace through the platform and export no metrics

**Status:** Accepted, 22 December 2026. Supersedes ADR 023

## Context

ADR 023 asked for OpenTelemetry traces and metrics. Workers can export traces without a library, including spans made in code, but can't export custom metrics. An exporter of our own would be the package's only runtime dependency and would send a request for every event.

The platform's automatic spans hold more than ours do: full addresses with their query string, and the user agent.

## Decision

Collection, projection and queries make spans through the Workers runtime, which exports them as OpenTelemetry. Our spans carry no address, cookie value or visitor text. There are no exported metrics. What a metric would have shown, the engine answers itself through `get_data_health`: the share confirmed, lost events, waiting page views and the time since the last event.

Tracing is a choice of the deployment and off until it turns it on. The guide states what the automatic spans contain. A deployment with its own tracing passes a `trace` adapter.

## Consequences

The package stays free of dependencies. Alerts need a query of `get_data_health`. A deployment that turns platform tracing on sends query strings and user agents to its trace store, which the engine can't prevent and the maintainers must weigh.
