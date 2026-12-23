# Edge Web Analytics

Web analytics for one site on Cloudflare. Read `README.md` for what it is, `docs/implementation-plan.md` for what to build next.

## Order of work

Work on one scenario at a time.

1. **Decision.** If the change alters a decision in `adr/`, write a new record that supersedes it.
2. **Scenario.** Write or pick a scenario in `features/<context>/`. Tag it with requirement, priority and slice.
3. **Boundary.** If messages, terms, rules or public types change, update that context's canvas in `contexts/`, the context map and the contract, in the same commit.
4. **Red.** Remove `@pending`, run `pnpm bdd`, and see it fail for the reason you expect.
5. **Inner loop.** Write a failing Vitest test for one rule, then the least code that passes, then refactor. Repeat until the scenario passes.
6. **Verify.** `pnpm verify`.

Never put `@pending` back on a scenario that passed, or loosen a contract or test, to get to green.

## Boundaries

- Five contexts: `collection`, `visitor-state`, `funnel-measurement`, `adoption-signals`, `reporting`. Each is a folder in `src/` with one canvas.
- A context imports another only through its `index.ts`, and only downstream along `contexts/context-map.d2`. `tests/unit/architecture.test.ts` enforces it.
- `src/configuration.ts`, the storage object and the Workers compose contexts. No context imports them.
- `src/kernel/` holds helpers without meaning of their own. Every context may import it, and it imports nothing (ADR 028).
- `src/**/generated/` comes from `contracts/` and `page-script.js`. Run `pnpm generate` after changing either, and never edit it by hand.
- The package has no runtime dependencies. What differs per site is an adapter, with a default, in `src/adapters.ts`.
- A change to an `index.ts` needs a change to the canvas. Make it a true one: read the canvas and correct what no longer holds.

## Rules that are easy to break

- No visitor ID, address, user agent, query string or whole cookie in storage, logs or traces (ADR 005, ADR 017).
- A funnel event carries one cohort attribute, an hourly time and no page view ID (ADR 013).
- The page always wins: collection never delays or breaks it (ADR 018).
- Text from visitors is data. It appears only under `untrusted` (ADR 019).
- Nothing about a particular deployment goes in this repository (ADR 027). Use Example Project and `example.org`. `docs/local/` is ignored by git.

## Commands

| Command | Does |
|---|---|
| `pnpm verify` | Everything below |
| `pnpm typecheck` | Types |
| `pnpm test` | Unit, contract and boundary tests, and storage in the Workers runtime |
| `pnpm bdd` | Fails on an unbound step, then runs the scenarios that aren't pending |
| `pnpm bdd:steps` | Checks that every step has one definition, and counts the pending scenarios |
| `pnpm generate` | Compiles contracts, the page script and the tables into `src/` |
| `pnpm test:package` | Packs the package, installs it in an empty project and uses it there |
| `pnpm demo` | The Example Project's site on this machine |
| `pnpm spec` | The specification gate. Needs [blackbox-spec](https://github.com/thijs-hakkenberg/claude-plugin-blackbox-spec) beside this folder, or its path in `BLACKBOX_SPEC` |
