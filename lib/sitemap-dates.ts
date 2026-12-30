export const TROY_SCHEDULE_UPDATED_AT = "2026-12-29T21:11:00.000Z";
export const TROY_IRELAND_UPDATED_AT = "2026-12-30T05:00:00.000Z";
export const TROY_FAQ_UPDATED_AT = "2026-12-29T23:26:00.000Z";
export const TROY_ABOUT_UPDATED_AT = "2026-12-29T16:17:55.000Z";
export const TROY_PRIVACY_UPDATED_AT = "2026-12-29T16:17:55.000Z";

export function parseTimestamp(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== "string" && typeof value !== "number") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function latestTimestamp(...values: unknown[]): Date | undefined {
  const dates = values
    .map(parseTimestamp)
    .filter((value): value is Date => value !== null);
  if (dates.length === 0) return undefined;
  return new Date(Math.max(...dates.map((value) => value.getTime())));
}

export function matchLastModified(
  kickoff: unknown,
  updatedAt?: unknown
): Date | undefined {
  return latestTimestamp(kickoff, updatedAt);
}
