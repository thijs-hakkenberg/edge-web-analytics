# Bounded Context Canvas · Reporting

## 1 · Name

**Reporting** (`reporting`)

## 2 · Purpose

Answer an agent's question with a number it can repeat safely: defined, dated, and honest about how sure it is. It holds the only definition of every metric and offers the same answers through MCP, HTTP and the fixed views.

## 3 · Strategic Classification

| Dimension | Value |
|---|---|
| Domain | core |
| Business model | engagement |
| Evolution | custom built |

## 4 · Domain Roles

- **Open host**: it serves many clients with one language
- **Interpreter**: it adds definition, freshness and warnings to counts

## 5 · Inbound Communication

| Collaborator | Relationship | Message type | Message |
|---|---|---|---|
| Agents | open host service | query | the eight tools (`tool-request`) |
| Views | open host service | query | the same tools |
| Collection | customer / supplier | query result | page counts, freshness and gaps |
| Funnel Measurement | customer / supplier | query result | funnel, retention and experiment counts |
| Adoption Signals | customer / supplier | query result | installs, hosts, pledges, totals |

## 6 · Outbound Communication

| Collaborator | Relationship | Message type | Message |
|---|---|---|---|
| Agents | published language | document | `answer`, `metric-catalogue` |
| Views | published language | document | three A2UI layouts, and the data for them |

## 7 · Ubiquitous Language

- **Metric**: a number with an ID, a definition, a unit and allowed breakdowns
- **Catalogue**: the only list of metrics
- **Envelope**: what surrounds every value: definition, period, freshness, completeness, confidence and warnings
- **Complete**: the period is over and its page views are classified
- **Untrusted**: text that visitors control
- **For publication**: a token's scope whose answers hide small groups
- **Suppressed**: hidden because fewer than five events stand behind it, or because it would give such a row away
- **Data health**: freshness, share confirmed, known losses and page views awaiting judgement

## 8 · Business Decisions

- **BD-1**: MCP and HTTP answer from one catalogue (ADR 003).
- **BD-2**: No answer leaves without its envelope (ADR 019).
- **BD-3**: No tool writes, and none accepts a query language (ADR 011).
- **BD-4**: Across steps that aren't linked, a ratio is marked as one of totals.
- **BD-5**: Tokens for publication hide breakdowns with fewer than five events. Other agents see them, with a warning below 30.
- **BD-6**: Access uses a token per agent, issued by a maintainer on the command line for 31 days at most. Every query is logged. A deployment may bring its own check.
- **BD-7**: A row names visitor text by its place under `untrusted`, never by repeating it.
- **BD-8**: Amounts in different currencies are never added.

## 9 · Assumptions

- Eight tools cover what campaign agents ask.
- Agents pass on warnings if they stand beside the value.

## 10 · Verification Metrics

- Differences between MCP and HTTP for the same question. Target: none.
- Query time at the 95th percentile for a 90-day report. Provisional target: 500 ms or less.
- Questions agents ask that no tool answers.

## 11 · Open Questions

- **OQ-2**: Which clients can show A2UI views today?
