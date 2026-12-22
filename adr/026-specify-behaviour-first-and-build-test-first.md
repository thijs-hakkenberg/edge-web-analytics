# 026 · Specify behaviour first and build test first

**Status:** Accepted, 22 December 2026

## Context

The riskiest parts are rules about time, privacy and duplicates. They are easy to state as examples and hard to check by reading code. Much of the code will be written by agents.

## Decision

Two loops, one inside the other.

1. **Behaviour (outer).** A Gherkin scenario comes first. Scenarios run through a driver that uses the engine from outside, over HTTP and MCP. A scenario that isn't built yet carries `@pending`. Work starts by removing that tag and watching the scenario fail.
2. **Units (inner).** Each rule starts with a failing Vitest test, then the least code that passes, then refactoring. Storage is tested in the Workers runtime, not against a mock.

Every step must have a definition, even in pending scenarios. A change that alters a boundary updates the canvas, the map and the contract in the same commit.

## Consequences

The features are the definition of done, and the number of pending scenarios shows honestly what is missing. The order of work can't be enforced by a tool; reviews look for it in the commits.
