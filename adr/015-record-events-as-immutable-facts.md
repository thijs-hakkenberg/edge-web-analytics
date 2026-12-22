# 015 · Record events as immutable facts with an idempotency key

**Status:** Accepted, 22 December 2026

## Context

Browsers retry, networks repeat, and some judgements come late: whether a page view was human is known only after the script had time to report.

## Decision

An event never changes. Each has an ID that makes a repeat harmless: a stored ID stops there and changes no count. A late judgement is a new event, so classification arrives as `page_classified`. Every count is a projection that can be rebuilt from the events, and a rebuild must match the original exactly.

## Consequences

Counts can be corrected by fixing a rule and replaying. Storage holds more rows than a table of totals would. Anything a projection needs must be in the event.
