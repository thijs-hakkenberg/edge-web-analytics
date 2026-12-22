# 007 · Join server and script data through a signed page view token

**Status:** Accepted, 22 December 2026

## Context

The server sees every request, bots included. The script sees only browsers that run it. Neither alone gives a trustworthy count, and an open collection endpoint accepts anything anyone sends.

A token per page view can't be part of a page that is cached and shared.

## Decision

The Collector stands in front of the site. It gives each HTML response a random page view ID in a signed, expiring token, and the script returns that token with its report. The page itself stays in the edge cache behind the Collector, which inserts the token afterwards and marks its own response as not to be stored. The token travels in a `meta` element, so a strict content security policy needs no inline script.

## Consequences

Server and script records join exactly, and a report without a valid token is refused. Every HTML response passes through a Worker and browsers fetch the page again on each visit. A page served some other way is not counted.
