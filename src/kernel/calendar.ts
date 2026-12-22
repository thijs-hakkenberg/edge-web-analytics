// Days, ISO weeks and months, always in UTC.
export const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, WEEK = 7 * DAY;

/** 2026-12-14T10:15:00Z */
export const timeOf = (ms: number) => `${new Date(ms).toISOString().slice(0, 19)}Z`;
/** 2026-12-14T10:00:00Z */
export const hourOf = (ms: number) => `${new Date(ms).toISOString().slice(0, 13)}:00:00Z`;
/** 2026-12-14 */
export const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const startOfDay = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const isDay = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(startOfDay(text)) && dayOf(startOfDay(text)) === text;

/** 2026-W51. The week belongs to the year of its Thursday. */
export function weekOf(ms: number): string {
  const day = startOfDay(dayOf(ms));
  const thursday = day + (3 - ((new Date(day).getUTCDay() + 6) % 7)) * DAY;
  const year = new Date(thursday).getUTCFullYear();
  return `${year}-W${String(1 + Math.floor((thursday - Date.UTC(year, 0, 1)) / WEEK)).padStart(2, "0")}`;
}
/** Monday 00:00 of an ISO week, or NaN when there is no such week. */
export function startOfWeek(week: string): number {
  const [, year, number] = /^(\d{4})-W(\d{2})$/.exec(week) ?? [];
  const fourth = Date.UTC(Number(year), 0, 4);
  const start = fourth - ((new Date(fourth).getUTCDay() + 6) % 7) * DAY + (Number(number) - 1) * WEEK;
  return !Number.isNaN(start) && weekOf(start) === week ? start : Number.NaN;
}
export const weeksBetween = (from: string, to: string) => Math.round((startOfWeek(to) - startOfWeek(from)) / WEEK);
