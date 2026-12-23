import type { AnalyticsEvent } from "../collection/index.ts";
import { timeOf } from "../kernel/index.ts";
import type { Install } from "./index.ts";

export interface InstallRules { script: string; downloads: string; releaseBase: string; countedFiles: string; scriptTarget: string }
export type Download = { target: string; counts?: Pick<Install, "version" | "platform"> };

const SAFE = /^(?!\.+$)[A-Za-z0-9._+-]{1,128}$/;
/** Strict, because anyone can put words in a download address and agents read versions. */
const VERSION = /^v?\d{1,4}(\.\d{1,4}){1,3}(-(alpha|beta|rc|dev|pre)(\.?\d{1,4})?)?$/;

/** The fixed address behind a download path, or null when the path isn't a plain version and file. */
export function readDownload(path: string, rules: InstallRules): Download | null {
  const parts = path.slice(rules.downloads.length).split("/");
  const [empty, version, file] = parts;
  if (parts.length !== 3 || empty !== "" || !SAFE.test(version!) || !SAFE.test(file!)) return null;
  const counted = new RegExp(rules.countedFiles).exec(file!);
  return {
    target: `${rules.releaseBase}/${version}/${file}`,
    ...(counted && { counts: { version: VERSION.test(version!) ? version! : "other", platform: counted.groups?.platform ?? "unknown" } }),
  };
}

const BUILD_AGENT = /\bCI\b|github-actions|gitlab-runner|jenkins|buildkite|circleci|travis/i;
/** Networks of large cloud providers, where builds run and few people sit. */
const CLOUD = new Set([8075, 14618, 16509, 15169, 396982, 13335, 14061, 16276, 20473, 24940, 31898, 36459, 45102, 63949]);
export const automated = (request: Request) =>
  BUILD_AGENT.test(request.headers.get("user-agent") ?? "") || CLOUD.has(Number((request.cf as { asn?: unknown } | undefined)?.asn));

const signal = (name: AnalyticsEvent["name"], now: number, data: NonNullable<AnalyticsEvent["data"]>): AnalyticsEvent => ({ id: crypto.randomUUID(), schema: 1, name, at: timeOf(now), data });
export const installFetched = (now: number, region: string) => signal("install_fetched", now, { region });
export const installRan = (now: number, install: Install) => signal("install_ran", now, { ...install });
