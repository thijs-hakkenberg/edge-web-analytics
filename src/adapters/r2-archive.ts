import type { AnalyticsEvent, Archive } from "../collection/index.ts";

/** Newline-delimited JSON in an R2 bucket: open files that can be read back, so counts can be rebuilt. */
export function r2Archive(bucket: Pick<R2Bucket, "put" | "list" | "get">, prefix = "events/"): Archive & Required<Pick<Archive, "read">> {
  return {
    async append(events) {
      await bucket.put(`${prefix}${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.ndjson`, events.map((event) => JSON.stringify(event)).join("\n"), { httpMetadata: { contentType: "application/x-ndjson" } });
    },
    async *read() {
      let cursor: string | undefined;
      do {
        const page = await bucket.list({ prefix, ...(cursor && { cursor }) });
        for (const { key } of page.objects) {
          const file = await bucket.get(key);
          if (!file) throw new Error(`Archive file ${key} disappeared while reading`);
          yield (await file.text()).split("\n").filter(Boolean).map((line) => JSON.parse(line) as AnalyticsEvent);
        }
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
    },
  };
}
