# 029 · Remember an opt-out with a cookie that is the same for everyone

**Status:** Accepted, 22 December 2026

## Context

An opt-out has to be remembered, or it would have to be repeated on every visit. Remembering needs storage in the browser, which is what the visitor just refused.

## Decision

Opting out deletes `vs` and sets `vs_off=1` for a year. The value is the same for everyone and is read only to honour the refusal. Global Privacy Control needs no cookie, because the browser sends it with every request.

## Consequences

The refusal cookie can't tell browsers apart. Clearing all cookies also clears the refusal; Global Privacy Control is the lasting way. A lawyer should confirm that remembering a refusal is strictly necessary storage (ADR 017).
