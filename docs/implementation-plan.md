# Implementation plan

For whoever builds the engine. The scenarios say what is done; this says in what order and why.

## What is left

Slices 1 to 10 are built, and their scenarios pass in Cloudflare's local runtime. These exit checks need a real site, a person or a release, and are open:

| Slice | Open |
|---|---|
| 1 | Added response time on Cloudflare. The 5 ms target is unmeasured |
| 5 | A real install script against a local Collector, up and down |
| 6 | A real agent's question, to see whether it repeats the warnings. The official MCP client works |
| 7 | Two weeks beside a baseline, then measured targets instead of provisional ones |
| 8 | An independent security review of the marker check |
| 9 | Basin. Its adapter is tested against a stand-in, never the service |
| 10 | Publishing, and a deployment by someone new to the project |

Views of the widget are not counted, only the hosts that show it: hourly deduplication hides the number. R14 and R15 wait, as below.

## The slices

Each slice cuts through every layer it needs and ends with something that works. Work through its scenarios one at a time, as [CLAUDE.md](../CLAUDE.md) describes. A slice is finished when none of its scenarios is `@pending`, its exit check holds and the canvases of the contexts it touched are still true.

To see what a slice contains: `grep -rA1 "@slice-3 " features`.

| Slice | Delivers | Requirements | Priority |
|---|---|---|---|
| 1 | A page passes through and is counted | R1, R2, R8 | P0 |
| 2 | A browser confirms it | R1 | P0 |
| 3 | Uniques without an ID | R2, R7 | P0 |
| 4 | The Adopt funnel in the browser | R2, R3 | P0 |
| 5 | Installs from a terminal | R4, R8 | P0 |
| 6 | Agents get answers | R5, R6, R9 | P0 |
| 7 | Late judgement and calibration | R1, R6 | P0 |
| 8 | The Host and Fund funnels | R10, R11 | P1 |
| 9 | Archive, retention, experiments, tags and views | R7, R12, R13, R16, R17, R18 | P1 |
| 10 | Release for others | none | P1 |
| Later | Core Web Vitals, a second storage backend | R14, R15 | P2 |

Slices 1 to 5 come first because they test the riskiest ideas: the token, the cookie's rules and the boundary with the terminal. The first useful release is after slice 6, and nobody should rely on its numbers before slice 7.

## The driver

Scenarios use the engine through the `Engine` interface in `tests/acceptance/engine.ts`. `driver.ts` implements it with Wrangler's test harness and real HTTP and MCP requests. The Worker it starts, `tests/simulation/worker.ts`, calls `createAnalytics` as a deployment does and injects a clock, an origin and other services. The package has no test-only setting. Only `events`, `storedText`, `spans` and `counts` look inside. When a member is missing, add only what the scenario at hand needs.

## Slice 1 · Walking skeleton

The Collector stands in front of an origin, passes the page through and records `page_served` after responding.

- **Contexts:** Collection
- **Decisions:** ADR 001, ADR 008, ADR 015, ADR 017, ADR 018
- **Contracts:** `analytics-event`, `storage/site-object.sql`
- **First failing test:** an accepted event keeps the path and drops the query string.
- **Build:** both Worker entry points, the storage object with its tables, `accept(event)` in one transaction, a `page_views` count.
- **Exit check:** stop the storage object by hand; the page still loads.
- **Watch for:** ISO weeks and UTC days. Write that function test first, with 28 December to 4 January as cases.

## Slice 2 · Token and script

The page view becomes something a browser can confirm.

- **Contexts:** Collection
- **Decisions:** ADR 006, ADR 007, ADR 015
- **Contracts:** `script-report`
- **First failing test:** a token changed in one character is refused.
- **Build:** token signing and checking, insertion with `HTMLRewriter`, the page script, the report endpoint, the visit rule, rate limits.
- **Exit check:** the script is at most 1.5 KB compressed, and a page under a strict content security policy reports without errors.
- **Watch for:** caching. The origin's page stays in the edge cache; the Collector inserts the token after the cache and answers with `Cache-Control: private, no-store`. If the token were inserted before the cache, every visitor would share one. The event ID is the page view ID with the report's sequence number, so that a retry repeats it.

## Slice 3 · Visitor state

The cookie and its rules.

- **Contexts:** Visitor State, Collection
- **Decisions:** ADR 005, ADR 013, ADR 017
- **Contracts:** `visitor-state`
- **First failing test:** given yesterday's cookie, the next page view is new today and not new this week.
- **Build:** a pure function from cookie, page view and date to flags, steps and the next cookie. Parsing that refuses anything outside the pattern. Refusal through Global Privacy Control and opt-out.
- **Exit check:** a property test over random visit histories: weekly uniques never exceed the sum of daily uniques, and no step counts twice.
- **Watch for:** the visitor can edit this value. An opt-out is remembered as ADR 029 says.

## Slice 4 · Adopt funnel in the browser

- **Contexts:** Funnel Measurement, Visitor State
- **Decisions:** ADR 002, ADR 004, ADR 013
- **Contracts:** `analytics-config`, `funnel_cohort`
- **First failing test:** a browser that jumps to the third step also counts for the second.
- **Build:** configuration loading and the checks a schema can't express (events that aren't declared, duplicate letters, a goal that isn't a step), splitting a step into one event per attribute, cohort counts.
- **Exit check:** two events from one browser can't be joined by any stored field. Try it with a query.
- **Watch for:** keyed IDs. They must make a retry harmless without letting anyone match the split events to each other or to a page view.

## Slice 5 · Installs

- **Contexts:** Adoption Signals, Funnel Measurement
- **Decisions:** ADR 009, ADR 018
- **Contracts:** `install` in `analytics-config`
- **First failing test:** a version or file name with anything but letters, digits, dots, dashes and underscores is refused.
- **Build:** `/install.sh` and `/dl/<version>/<file>`, bot and build detection, the daily reading of external totals.
- **Exit check:** a real install script, pointed at a local Collector, installs with collection up and with it down.
- **Watch for:** the redirect target is built from configuration only. A checksum file isn't an install.

## Slice 6 · Answers

- **Contexts:** Reporting, and all others for traces
- **Decisions:** ADR 003, ADR 011, ADR 019, ADR 031
- **Contracts:** `tool-request`, `answer`, `metric-catalogue`
- **First failing test:** a metric that isn't in the catalogue is refused with the list of those that are.
- **Build:** the catalogue from `metric-catalogue.json`, one query function behind MCP and HTTP, the envelope, tokens, the query log, OpenTelemetry.
- **Exit check:** connect a real agent, ask how last week's installs compare with the week before, and see whether it repeats the warnings.
- **Watch for:** adding a metric in code. Metrics are defined in the catalogue file and nowhere else.

**P0 is complete here, apart from calibration.**

## Slice 7 · Late judgement and calibration

- **Contexts:** Collection, Reporting
- **Decisions:** ADR 012, ADR 016
- **First failing test:** a page view that is 29 minutes old is not classified yet.
- **Build:** the stylesheet probe, the alarm, classification, `get_data_health`.
- **Exit check:** two weeks beside a baseline tool with every large gap explained. Then replace the provisional targets with measured ones in `spec.manifest.yaml` and ADR 018.

## Slice 8 · Host and Fund

- **Contexts:** Adoption Signals, Funnel Measurement, Visitor State
- **Decisions:** ADR 004, ADR 010
- **First failing test:** `169.254.169.254` and names that resolve to private addresses are not public hosts.
- **Build:** widget requests forwarded at most once an hour per host and location, verification, pledges, the outbound redirect.
- **Exit check:** a security review of the verification request, the one place where the engine fetches an address a stranger chose.
- **Watch for:** a name that is public when checked and private when fetched.

## Slice 9 · Archive, retention, experiments, tags and views

Five independent parts. Start with the archive, because the 90-day limit makes it the only one with a deadline.

- **Contexts:** Collection, Funnel Measurement, Reporting
- **Decisions:** ADR 008, ADR 020, ADR 021, ADR 022, ADR 024
- **First failing test:** projecting a list of events twice gives the same counts as projecting it once.
- **Build:** export to Basin and rebuild, `returned`, experiment variants in the token, content tags as breakdowns, three A2UI templates.
- **Exit check:** counts rebuilt from the archive equal the originals exactly.

## Slice 10 · Release for others

- **Decisions:** ADR 027, ADR 028
- **Build:** a demo site for the Example Project, a security policy, a changelog and versioned releases.
- **Exit check:** someone who hasn't seen the project deploys it with only the [guide](implementation-guide.md). Where they get stuck, fix the guide.

## Later

R14 reads Core Web Vitals from Cloudflare. R15 adds a second storage backend for several sites and would reopen ADR 001 and ADR 008. Both wait for someone who needs them.

## Before a public launch

- A lawyer confirms the legal basis for the cookie, its cohort fields and the experiment variant (ADR 017).
- The open questions on all five canvases are answered or knowingly postponed.
