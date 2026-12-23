# 013 · Declare cohorts upfront and count each attribute separately

**Status:** Accepted, 22 December 2026

## Context

Conversions are more useful split by channel, landing page or region. A stored combination of all of them can single out one browser.

| Cohort | Values | Fixed when |
|---|---|---|
| Channel | configured source codes | at entry |
| Landing group | configured page groups | at entry |
| Region | home country, rest of EU, rest of world | at each step |
| Engagement | 1, 2–3 or 4+ visits | on entering the bucket |
| Declared flag, such as having read the security page | yes or no | when it happens |

## Decision

1. Cohorts are declared, coarse and used for reporting only, never to personalise or retarget.
2. A funnel step is stored as one event per attribute, never as the combination. The archive follows the same rule.
3. These split events have separate keyed IDs, a time rounded to the hour and no page view ID.
4. A combination needs an explicit declaration. The reference configuration has one: channel with engagement.
5. Entering an engagement bucket is an event of its own, and later steps are compared with that count. Stamping the bucket at conversion would flatter engaged visitors, because converters had more time to become engaged.
6. Installs keep region only. Widget hosts have no visitor cohort.

## Consequences

The stored data can't be reassembled into one browser's profile. Combinations nobody declared can never be analysed.
