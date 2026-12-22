# 021 · Run one declared experiment at a time

**Status:** Accepted, 22 December 2026

## Context

An experiment that is watched daily and stopped on a good day finds effects that aren't there. Several at once interfere with each other and add cookie fields.

## Decision

One experiment runs at a time. It declares its variants, goal step, sample size and end date before it starts. The Collector picks a variant at random and puts it in the page view token; the script's report saves it in the cookie and counts one `experiment_exposed`. Later steps carry the variant as a cohort attribute.

## Consequences

Existing tables hold the results. Browsers that opt out or block the script aren't counted. Answers say whether the planned sample was reached, and don't name a winner before that.
