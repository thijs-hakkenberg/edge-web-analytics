// Published language of Adoption Signals. Canvas: contexts/adoption-signals-canvas.md

export interface Install { version: string; platform: string; region: string; automated: boolean }

/** A site that shows the widget. Displayed is not the same as verified. */
export interface WidgetHost { host: string; firstSeen: string; lastSeen: string; verifiedAt: string | null }
