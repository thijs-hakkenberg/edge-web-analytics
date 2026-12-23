# 005 · Keep visitor state in the browser and store no visitor ID

**Status:** Accepted, 22 December 2026

## Context

Uniques and multi-day funnels need memory of earlier visits. Kept on the server, that memory is a profile. A daily hash of address and user agent is still a fingerprint, and it forgets overnight.

## Decision

One small first-party cookie holds the browser's own progress, for example `1.20261222.2026W50.hn.a2h1f1.docs.e2.s1p0.xb`: format version, last-seen date, entry week, first source, furthest step per funnel, landing group, visits up to four, yes-or-no flags and experiment variant. The server reads it, counts what is new and forgets it.

1. The cookie is set on the script's report, never on the page. Clients without JavaScript don't look like new visitors, and pages stay cacheable.
2. A last-seen date before today, this ISO week or this month counts once for each.
3. A step counts only beyond the stored progress. Reaching a later step fills in the skipped ones, except optional steps, which have a flag of their own.
4. Funnel and cohort fields reset 13 weeks after the entry week. The last-seen date stays, so uniques remain right.
5. The cookie expires 13 weeks after the last visit and is `Secure`, `HttpOnly` and `SameSite=Lax`.
6. Its values are never stored together.

## Consequences

No stored record identifies anyone. Uniques are browsers, not people: cleared cookies, private windows and second devices count again, and two tabs opened at once on a first visit can count twice. Visitors who block the script are missing from uniques and funnels. The visitor can edit the cookie, so its content is input to validate, not a fact.
