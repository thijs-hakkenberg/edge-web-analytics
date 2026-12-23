import { validate } from "./generated/report.ts";

export interface Report {
  token: string; type: "confirmed" | "left" | "custom"; sequence: number;
  key?: string; fields?: Record<string, string | number | boolean>; path?: string; visibleSeconds?: number;
}
export interface ReportRules { customEvents?: { key: string; fields?: string[] }[] }

const MAX_BYTES = 8192;

/** The report, or null when it has another shape or names something undeclared. */
export function readReport(body: string, rules: ReportRules): Report | null {
  if (body.length > MAX_BYTES) return null;
  let report: Report;
  try { report = JSON.parse(body); } catch { return null; }
  if (!(validate as (value: unknown) => boolean)(report)) return null;
  if (report.type !== "custom") return report.key || report.fields ? null : report;
  const declared = rules.customEvents?.find(({ key }) => key === report.key);
  return declared && Object.keys(report.fields ?? {}).every((field) => declared.fields?.includes(field)) ? report : null;
}
