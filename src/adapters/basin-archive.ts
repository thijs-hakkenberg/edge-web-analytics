import type { AnalyticsEvent, Archive } from "../collection/index.ts";

/** A Basin Pipelines stream binding. */
export interface Stream { send(records: object[]): Promise<void> }

/**
 * Sends events to Basin, for analysis with SQL. A Worker can't read them back, so
 * give `readable` an archive that can, such as r2Archive, to keep rebuilds possible.
 */
export function basinArchive(stream: Stream, readable?: Archive): Archive {
  return {
    async append(events: AnalyticsEvent[]) {
      await readable?.append(events);
      // The nested parts travel as JSON text, so that one fixed table schema fits every event.
      await stream.send(events.map(({ id, schema, name, at, path, source, ...rest }) => ({ id, schema, name, at, path: path ?? null, source: source ?? null, body: JSON.stringify(rest) })));
    },
    ...(readable?.read && { read: () => readable.read!() }),
  };
}
