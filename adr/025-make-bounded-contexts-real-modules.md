# 025 · Make the bounded contexts real modules

**Status:** Accepted, 22 December 2026

## Context

The engine has five contexts: Collection, Visitor State, Funnel Measurement, Adoption Signals and Reporting. Boundaries that exist only in a diagram disappear from the code within months.

## Decision

Each context is a folder under `src/` with a canvas in `contexts/`. Other contexts may import only its `index.ts`, and only along an edge of the context map: the downstream context imports from the upstream one. A test enforces both. The specification gate requires every context to have a canvas and a place on the map, and requires a change to `index.ts` to come with a change to the canvas.

Pledges, fundraiser clicks and external totals belong to Adoption Signals, because they are conversions outside the page. Retention and experiment counts belong to Funnel Measurement, because they are counts over cohorts. Accepted events and their archive belong to Collection. The Workers and the storage object compose the contexts and hold no rules of their own.

## Consequences

The map, the canvases and the code can't drift apart unnoticed. The gate sees that a canvas changed, not whether it is right; a reviewer must still read it.
