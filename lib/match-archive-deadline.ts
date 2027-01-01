export const ARCHIVE_BACKFILL_BUDGET_MS = 50_000;
export const ARCHIVE_BACKFILL_PASS_MARGIN_MS = 2_000;
export const ARCHIVE_BACKFILL_MIN_PASS_MS = 8_000;
export const ARCHIVE_BACKFILL_BATCH_SIZE = 8;

export function canStartArchiveBackfillPass(options: {
  nowMs: number;
  deadlineMs: number;
  longestPassMs: number;
  marginMs?: number;
  minPassMs?: number;
}): boolean {
  const marginMs = options.marginMs ?? ARCHIVE_BACKFILL_PASS_MARGIN_MS;
  const minPassMs = options.minPassMs ?? ARCHIVE_BACKFILL_MIN_PASS_MS;
  const estimatedPassMs = Math.max(0, options.longestPassMs, minPassMs);
  return options.nowMs + estimatedPassMs + marginMs <= options.deadlineMs;
}

export function canStartArchiveBackfillFixture(options: {
  nowMs: number;
  deadlineMs: number;
  marginMs?: number;
}): boolean {
  const marginMs = options.marginMs ?? ARCHIVE_BACKFILL_PASS_MARGIN_MS;
  return options.nowMs + marginMs <= options.deadlineMs;
}
