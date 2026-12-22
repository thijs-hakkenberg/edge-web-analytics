# 030 · Learn of clicks and pledges from responses that pass through

**Status:** Accepted, 22 December 2026

## Context

A fundraiser click and a pledge advance a browser's progress, but neither is reported by the page script. ADR 005 lets only a report *create* the visitor cookie. A pledge is stored by the site, which should not need credentials for the engine or a copy of the visitor's cookie rules.

## Decision

A click on a configured redirect, and a response of the site that carries the header `Edge-Analytics-Pledge: id=…; amount=…; currency=…`, may *update* an existing `vs` cookie. They never create one. The Collector removes the header before the visitor sees the response. The amount is in minor units, and the ID must not be personal.

## Consequences

Any origin can announce a pledge with one header. A pledge without visitor state still counts as a pledge, but not as a funnel step. Pages still never set a cookie.
