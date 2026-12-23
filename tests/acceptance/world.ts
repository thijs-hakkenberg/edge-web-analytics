import { After, setDefaultTimeout, setWorldConstructor, World } from "@cucumber/cucumber";
import { RunningEngine } from "./driver.ts";
import type { Asked, Client, ClientOptions, Engine, WidgetSite } from "./engine.ts";

export class Scenario extends World {
  engine: Engine = new RunningEngine();
  clients: Client[] = [];
  site?: WidgetSite;
  asked: Asked[] = [];
  answers: unknown[] = [];
  lastResponse?: Response;
  deployment?: { accepted: boolean; message: string };
  before?: unknown;

  /** "It" in a scenario: the client named last. */
  get it(): Client {
    const client = this.clients.at(-1);
    if (!client) throw new Error("The scenario names no client yet");
    return client;
  }
  get answer() {
    const asked = this.asked.at(-1);
    if (!asked?.ok) throw new Error(`There is no answer: ${asked ? asked.message : "nothing was asked"}`);
    return asked.answer;
  }
  async meet(options: ClientOptions) { this.clients.push(await this.engine.client(options)); }
  at(date: string) { return this.engine.setTime(`${date}T10:15:00Z`); }
}
setWorldConstructor(Scenario);
setDefaultTimeout(30_000);
// Nothing a scenario started may run on into the next one.
After(async function (this: Scenario) { await this.engine.settle(); });
