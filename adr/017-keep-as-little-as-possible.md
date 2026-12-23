# 017 · Keep as little as possible, and honour a refusal

**Status:** Accepted, 22 December 2026

## Context

The design aims to qualify for the Dutch exemption for analytics with little or no privacy impact. The same law covers scripts, pixels and fingerprinting, and other EU countries have rules of their own. This is a design aim and not legal advice: a lawyer must confirm it before a launch, including the cohort fields and the experiment variant.

## Decision

| Data | Handling |
|---|---|
| IP address | Used in memory for the request; never stored or hashed |
| User agent | Reduced to device type and bot class |
| Country | Stored as a country code from Cloudflare |
| Page address | Path only; the query string is read for the source code and dropped |
| Widget viewers | No cookie and no viewer data; only the host name |
| Pledges | An ID, an amount and a source; names and contact details stay in the pledge system |

A browser that sends Global Privacy Control or has opted out gets no cookie and no flags, and always sees the original of an experiment. Public reports hide any breakdown with fewer than five events. If request logs are exported for audits or backfill (Cloudflare Logpush), the address field is left out.

## Consequences

There is little to leak and little to explain in a privacy statement. Visitors who refuse are missing from uniques and funnels, and abuse can't be traced back to an address.
