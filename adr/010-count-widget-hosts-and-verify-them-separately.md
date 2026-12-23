# 010 · Count widget host names and verify them separately

**Status:** Accepted, 22 December 2026

## Context

The unit of the Host funnel is a website, not a viewer. A widget can be copied onto a site that doesn't run the project, and anyone can send a request with an invented referrer.

## Decision

The embed snippet sets `referrerpolicy="origin"`, so the server learns the host name and nothing else. Private and local hosts are ignored. A host is *displayed* once it requests the widget and *verified* once a check finds the project's marker on it. The two are always reported apart. The check visits public host names only, follows no redirects, has a short timeout and runs once per host per day.

## Consequences

No viewer is recorded. A site that hides its referrer isn't counted. Verification needs a marker that site owners agree to publish; its path is configuration.
