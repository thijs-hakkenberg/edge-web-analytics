# 004 · Use three short funnels: Adopt, Host and Fund

**Status:** Accepted, 22 December 2026

## Context

An open source project that can be installed, embedded and funded has three audiences. Developers install it, site owners embed its widget and supporters pay for it.

| Option | Strength | Weakness |
|---|---|---|
| One long funnel | One number to report | Someone who funds the project need not install it, so people who never meant to go on count as lost |
| One funnel per goal | Each rate has a clear unit and audience | Three rates to follow |
| One per audience or channel | Fine detail | Too little traffic in each to read |

## Decision

The reference configuration has three funnels of five steps.

| Funnel | Counts | Steps |
|---|---|---|
| Adopt | installs | visit, install section, copy command, script fetched, script ran |
| Host | websites | visit, widget page, copy snippet, site live, live at 30 days |
| Fund | outbound fundraiser clicks | visit, campaign page, pledge (optional), fundraiser click, donated |

Funnels are split by source rather than multiplied. The engine itself knows no funnel by name; another site declares its own. Hosting providers that offer the project are too few for a funnel and are tracked outside the engine.

## Consequences

Three rates are reported in place of one. Reading documentation and visiting the source repository are supporting events, not steps, because many people convert without either. Clicks on a widget arrive as new visits with the source `widget`, which shows what each live site brings back.
