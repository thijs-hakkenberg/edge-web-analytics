# Bounded Context Canvas · Visitor State

## 1 · Name

**Visitor State** (`visitor-state`)

## 2 · Purpose

Let a browser carry its own progress, so that the engine can tell a new visitor from a returning one, and a first conversion from a repeat, without ever knowing who it is. It reads the cookie, says what is new, writes the next cookie and forgets.

## 3 · Strategic Classification

| Dimension | Value |
|---|---|
| Domain | core |
| Business model | compliance |
| Evolution | genesis |

## 4 · Domain Roles

- **Specification context**: it holds the cookie's format and rules
- **Privacy boundary**: nothing it reads leaves as a set

## 5 · Inbound Communication

| Collaborator | Relationship | Message type | Message |
|---|---|---|---|
| Visitor's browser | conformist (HTTP) | document | the `vs` cookie, a Global Privacy Control signal |
| Visitor | customer / supplier | command | opt out |
| Collector | customer / supplier | command | advance the state by one signal: a page view, a declared event, a pledge or a click |
| Configuration | conformist | document | ordered steps, flags, landing groups and cohorts |

## 6 · Outbound Communication

| Collaborator | Relationship | Message type | Message |
|---|---|---|---|
| Collection | customer / supplier | query result | flags for new day, week and month |
| Funnel Measurement | customer / supplier | query result | steps reached for the first time, cohort attributes one by one, return after N weeks |
| Adoption Signals | customer / supplier | query result | whether the browser refuses to be measured |
| Visitor's browser | published language | document | the next `vs` cookie (`visitor-state`), or `vs_off` after an opt-out |

## 7 · Ubiquitous Language

- **Visitor**: a browser, not a person
- **Entry week**: the ISO week of a browser's first confirmed page view; it names its cohort
- **Progress**: the furthest step reached in each funnel
- **Optional step**: a step with a flag of its own, never filled in from a later one
- **Engagement**: the number of visits, up to four
- **Flag**: a declared yes-or-no fact
- **Window**: 13 weeks from the entry week
- **Refusal**: Global Privacy Control or an opt-out

## 8 · Business Decisions

- **BD-1**: There is no visitor ID (ADR 005).
- **BD-2**: The cookie is set only on a script report, never on a page.
- **BD-3**: A refusal means no cookie and no flags (ADR 017).
- **BD-4**: Progress and cohort reset after the window. The last-seen date doesn't.
- **BD-5**: Attributes leave one at a time (ADR 013).
- **BD-7**: An opt-out is remembered in a cookie that is the same for everyone (ADR 029).
- **BD-8**: Pledges and clicks may update a cookie that exists, never create one (ADR 030).
- **BD-6**: A cookie that can't be read is treated as absent.

## 9 · Assumptions

- A lawyer confirms that the cookie, with its cohort fields and variant, fits the analytics exemption.
- Double counts from two tabs on a first visit are rare enough to ignore.
- Few visitors edit their cookie. Those who do can distort only their own counts.

## 10 · Verification Metrics

- Stored fields that could link two page views of one browser. Target: none.
- Weekly uniques never exceed the sum of daily uniques for the same week.
- Cookie size stays below 160 characters.

## 11 · Open Questions

- **OQ-2**: Do visitors from other EU countries need different handling?
