# Bounded Context Canvas · Funnel Measurement

## 1 · Name

**Funnel Measurement** (`funnel-measurement`)

## 2 · Purpose

Say how many of the browsers that arrived in a given week went on to do what the site hopes for, where they stopped, and whether they came back. It counts cohorts, never individuals, and says plainly where two steps can't be tied together.

## 3 · Strategic Classification

| Dimension | Value |
|---|---|
| Domain | core |
| Business model | revenue |
| Evolution | custom built |

## 4 · Domain Roles

- **Analysis context**: it turns facts into counts by cohort
- **Specification context**: it holds the funnel and experiment definitions

## 5 · Inbound Communication

| Collaborator | Relationship | Message type | Message |
|---|---|---|---|
| Collection | published language | event | accepted events |
| Visitor State | customer / supplier | query result | steps reached, cohort attributes, return after N weeks |
| Adoption Signals | published language | event | install, host and fundraiser events |
| Maintainers | customer / supplier | document | funnels, cohorts and one experiment, reviewed as configuration |

## 6 · Outbound Communication

| Collaborator | Relationship | Message type | Message |
|---|---|---|---|
| Reporting | customer / supplier | query result | step counts, entrants, retention and experiment counts by entry week and one cohort attribute |
| Collection | published language | event | `funnel_step`, `cohort_entered`, `returned`, `experiment_exposed`, one per attribute |

## 7 · Ubiquitous Language

- **Funnel**: an ordered list of declared steps towards one goal, with a version
- **Entry**: a browser's first step in the window
- **Cohort**: the browsers that entered in one ISO week, optionally split by one attribute
- **Linked**: two steps known to be by the same browser
- **Ratio of totals**: what is reported across steps that are not linked
- **Entering a bucket**: becoming, for example, a visitor with 2–3 visits; counted as `cohort_entered`
- **Returned**: seen again in a later week
- **Entrants**: the browsers that ever held an attribute; what its later steps are a share of
- **Exposed**: counted as having seen an experiment's variant

## 8 · Business Decisions

- **BD-1**: Funnels are declared before they are measured. Versions are never merged (ADR 002).
- **BD-2**: One stored event per attribute, never the combination, unless the pair is declared (ADR 013).
- **BD-3**: Later steps of an engagement bucket are compared with entries to that bucket.
- **BD-4**: One experiment at a time, with its sample and end date set before it starts (ADR 021).
- **BD-6**: An experiment reports a 95% Wilson interval for each variant and never names a winner.
- **BD-7**: Steps outside the browser are derived once, when the event is accepted, so counts can be made again without the configuration of that day.
- **BD-5**: Split events have separate keyed IDs, hourly times and no page view ID.

## 9 · Assumptions

- Thirteen weeks covers most journeys from first visit to conversion.
- Weekly cohorts are large enough to compare. A small site may need longer periods.

## 10 · Verification Metrics

- Within one cohort, no linked step counts more browsers than the step before it, optional steps aside.
- Totals over any one attribute equal the total for all.
- Experiments stopped before their planned sample or end date. Target: none.

## 11 · Open Questions

- **OQ-2**: The counts are updated in Collection's storage transaction (ADR 008). Should this context own its storage?
- **OQ-3**: "Live at 30 days" is a property of a host, not a browser. Is a funnel the right shape for it?
