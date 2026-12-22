# 009 · Measure installs without telemetry in the installer

**Status:** Accepted, 22 December 2026

## Context

A terminal has no cookie, so an install can't be tied to a visit. An installer that reports home would be the wrong thing to ship from a project that asks for trust. Fetching a script doesn't prove that it ran.

## Decision

The install script and the release files are requested through the site's own paths. `/install.sh` counts a fetch. `/dl/<version>/<file>` counts a run and redirects to the fixed release address. Only the release archive counts, not its checksum file.

Everyone gets the same install command. A channel code in the address is possible but stays off, because a command that varies looks suspicious.

Until a release uses the download path, daily totals from the code host stand in, reported as external totals.

## Consequences

"Script ran" means that the script got as far as downloading the release. It doesn't show that the install succeeded, since a checksum or platform check may still stop it. Installs by other means, such as container images, are not counted. The boundary between browser and terminal is marked as not linked, and only totals are compared across it.
