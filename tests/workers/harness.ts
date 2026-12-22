// Test only. A bare Durable Object that lets a test run the storage contract in
// the real runtime. The engine's own storage object replaces it in slice 1.
import { DurableObject } from "cloudflare:workers";

export class StorageHarness extends DurableObject {}
export default { fetch: () => new Response(null, { status: 404 }) } satisfies ExportedHandler;
