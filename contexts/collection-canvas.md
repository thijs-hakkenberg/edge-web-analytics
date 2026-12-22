# Bounded Context Canvas · Collection

## 1 · Name

**Collection** (`collection`)

## 2 · Purpose

Turn what happens on the site into facts that can be trusted to a stated degree. Collection stands in front of every page, recognises a genuine report, drops personal data and duplicates, and says how sure it is that a page view was a person. It never stands in the way of the page.

## 3 · Strategic Classification

| Dimension | Value |
|---|---|
| Domain | core |
| Business model | engagement |
| Evolution | custom built |

## 4 · Domain Roles

- **Gateway context**: every signal from the browser enters here
- **Record context**: it owns the accepted events and their archive

## 5 · Inbound Communication

| Collaborator | Relationship | Message type | Message |
|---|---|---|---|
| Visitor's browser | conformist (HTTP) | query | request a page |
| Page script | published language | command | report a view, a declared event or leaving (`script-report`) |
| Visitor State | customer / supplier | query result | new-visitor flags and steps reached |

## 6 · Outbound Communication

| Collaborator | Relationship | Message type | Message |
|---|---|---|---|
| Funnel Measurement | published language | event | accepted events (`analytics-event`) |
| Adoption Signals | published language | event | accepted events, such as an install script request |
| Reporting | customer / supplier | query result | page counts, freshness and gaps |
| Archive | published language | event | accepted events older than 90 days, or in batches |

## 7 · Ubiquitous Language

- **Page view**: an HTML page served, or a navigation within a page
- **Token**: a signed, expiring proof that this engine served a page view
- **Report**: what the page script sends back with a token
- **Confirmed**: a page view whose report carried a valid token
- **Confidence class**: confirmed, likely human, bot or agent, or unknown
- **Accepted event**: an immutable fact with an ID that counts once
- **Visit**: a confirmed page view that arrives from another site or with no referrer
- **Stylesheet probe**: a small file whose request shows that a real browser rendered the page

## 8 · Business Decisions

- **BD-1**: The page wins. Any failure here leaves the page unchanged (ADR 018).
- **BD-2**: A report without a valid, unexpired token is refused (ADR 007).
- **BD-3**: An event ID counts once (ADR 015).
- **BD-4**: Address, user agent and query string never reach storage (ADR 017).
- **BD-5**: Confidence classes are never merged (ADR 016). Silent page views are classified after 30 minutes.
- **BD-6**: Only declared event keys and fields are accepted.

## 9 · Assumptions

- Bots that run JavaScript are few enough for "confirmed" to be useful. Calibration must show this.
- 400 bytes per event is a fair estimate, which gives room for about 25 million events.
- One storage object can take the site's writes.

## 10 · Verification Metrics

- Share of page views that are confirmed, compared with the baseline tool. Every large gap has an explanation.
- Added response time at the 95th percentile. Provisional target: 5 ms or less.
- Time until an event can be queried. Provisional target: 5 seconds or less.
- Counts after a full rebuild equal the originals exactly.

## 11 · Open Questions

- **OQ-1**: The storage transaction updates counts owned by other contexts. Is that coupling acceptable, or should counts follow asynchronously?
- **OQ-2**: How long may a token live? A tab can stay open for days.
- **OQ-3**: How long are archived events kept?
