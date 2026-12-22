# 020 · Measure weekly retention by entry week

**Status:** Accepted, 22 December 2026

## Context

Whether people come back is worth knowing, and the cookie already holds the entry week and the last-seen date.

## Decision

The first confirmed page view in a later week counts once as `returned`, with the number of weeks since entry. Divided by the size of the entry cohort, this gives a curve of up to 13 weeks.

## Consequences

Retention needs no new cookie field. It counts browsers, not people, and a browser that returns after 13 weeks starts a new cohort.
