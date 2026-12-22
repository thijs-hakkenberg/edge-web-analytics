// Published language of Adoption Signals. Canvas: contexts/adoption-signals-canvas.md
export { automated, installFetched, installRan, readDownload, type Download, type InstallRules } from "./installs.ts";
export { hostVerified, isPublicHost, liveHosts, showsMarker, sightHost, widgetHostOf } from "./hosts.ts";
export { fundraiserClicked, PLEDGE_HEADER, pledgeMade, readPledge, type Pledge } from "./funding.ts";
export { externalTotals, readTotals, type TotalsSource, type Reading } from "./totals.ts";
export { projectSignals } from "./projection.ts";

export interface Install { version: string; platform: string; region: string; automated: boolean }

/** A site that shows the widget. Displayed is not the same as verified. */
export interface WidgetHost { host: string; firstSeen: string; lastSeen: string; verifiedAt: string | null }
