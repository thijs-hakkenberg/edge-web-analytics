# Bounded Context Canvas · Adoption Signals

## 1 · Name

**Adoption Signals** (`adoption-signals`)

## 2 · Purpose

Recognise conversions that happen outside the page: an install in a terminal, a widget on someone else's website, a pledge, a click to the fundraiser. Each arrives in a form this engine doesn't control, so this context translates it and says how much it proves.

## 3 · Strategic Classification

| Dimension | Value |
|---|---|
| Domain | core |
| Business model | revenue |
| Evolution | genesis |

## 4 · Domain Roles

- **Anticorruption layer**: it translates requests and totals from outside into the engine's own terms
- **Verification context**: it checks whether a host really runs the project

## 5 · Inbound Communication

| Collaborator | Relationship | Message type | Message |
|---|---|---|---|
| Install script | anticorruption layer | query | request the script, request a release file |
| Another website's visitors | anticorruption layer | query | request the widget |
| Site's pledge system | customer / supplier | event | pledge stored: ID, amount and currency, in a header of its response (ADR 030) |
| Visitor's browser | conformist (HTTP) | query | follow the fundraiser link |
| Visitor State | customer / supplier | query result | whether the browser refuses to be measured |
| Collection | published language | event | accepted events |
| Code host, fundraiser | anticorruption layer | document | daily totals |

## 6 · Outbound Communication

| Collaborator | Relationship | Message type | Message |
|---|---|---|---|
| Funnel Measurement | published language | event | `install_fetched`, `install_ran`, `widget_host_seen`, `pledge_made`, `fundraiser_clicked` |
| Reporting | customer / supplier | query result | installs, live hosts, pledges, clicks, external totals |
| Install script | open host service | document | a redirect to a fixed release address |
| Another website | anticorruption layer | query | look for the project's marker, at most once a day until found |
| Public DNS service | anticorruption layer | query | the addresses behind a host name, before contacting it |

## 7 · Ubiquitous Language

- **Script fetched**: the install script was requested, by something other than a known bot
- **Script ran**: the script requested a release archive. It says nothing about whether the install succeeded
- **Host**: a public host name that requested the widget
- **Displayed**: the host requested the widget
- **Verified**: a check found the project's marker on the host
- **Live**: requested the widget in the last 30 days
- **Pledge**: a promise stored by the site, optional on the way to a donation
- **Fundraiser click**: an outbound click through the configured redirect. The Fund funnel counts a browser's first
- **External total**: a number another service reports, tied to nothing here

## 8 · Business Decisions

- **BD-1**: The installer contains no telemetry (ADR 009).
- **BD-2**: Only release archives count as installs, not checksum files.
- **BD-3**: Displayed and verified hosts are reported apart (ADR 010).
- **BD-4**: Redirect targets come from configuration, never from a request.
- **BD-5**: A pledge is never assumed from a later step.
- **BD-7**: Only a host whose addresses are all public is contacted, and redirects aren't followed.
- **BD-8**: A version that doesn't look like one is counted as `other`.
- **BD-6**: Names and contact details never enter.

## 9 · Assumptions

- Few people download a release archive through the site by hand.
- Automated builds can often be recognised by their user agent. The rest inflate installs.
- Most sites that embed the widget send an origin referrer.

## 10 · Verification Metrics

- Installs compared with the code host's download counts for the same release. Every large gap has an explanation.
- Share of displayed hosts that are verified.
- Checks sent to a private address. Target: none.

## 11 · Open Questions

- **OQ-1**: Can the next release use the site's download path? Until then, installs rest on the code host's totals.
- **OQ-2**: Does the fundraiser offer an API, or does someone enter totals by hand?
- **OQ-4**: A name can be public when looked up and private when fetched. Workers can't reach private networks by default, but is that enough when a deployment adds a VPC binding?
- **OQ-3**: Will site owners publish a marker, and can it avoid revealing a version?
