# 016 · Keep confidence classes apart

**Status:** Accepted, 22 December 2026

## Context

Some page views come from people, some from crawlers and agents, and some can't be told apart. One blended number hides that.

## Decision

Each page view gets one class.

| Class | Evidence |
|---|---|
| Confirmed | The script returned a valid token |
| Likely human | No script, but the request looks like navigation and loaded the stylesheet probe |
| Bot or agent | A declared crawler or AI agent, or a request that behaves like one |
| Unknown | Everything else |

Page views that never report are classified after 30 minutes. No answer adds classes together without saying so. Visits, uniques and funnel steps use confirmed page views only.

## Consequences

Readers see how sure a number is. A headless browser that runs the script still counts as confirmed. Recent periods are incomplete until the 30 minutes have passed, and answers say so.
