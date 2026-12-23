# 019 · Answer every question in one envelope

**Status:** Accepted, 22 December 2026

## Context

An agent repeats what it is told. A bare number invites a confident sentence without its definition, period or doubts. Text from visitors inside an answer can also carry instructions.

## Decision

Every answer, through MCP or HTTP, carries the metric with its definition and version, the period and time zone, how fresh the data is, whether the period is complete, the confidence class, and warnings such as a small sample. Text that came from visitors is limited in length and appears only under `untrusted`. Access uses short-lived, read-only tokens per agent, and every query is logged.

## Consequences

Answers are longer than the number in them. Clients must treat `untrusted` as data; the engine can label such text but can't make a model ignore it.
