export type TroyMatchDataBundleRequest = {
  oddsEventIds?: number[];
  leagueIds?: number[];
  ratingEventId?: number;
  playerId?: number;
};

export type TroyMatchDataBundle = {
  oddsRowsByEventId: Record<string, any>;
  leaguesById: Record<string, any>;
  rating: number | null;
  ratingEventId: number;
  playerId: number;
};

function uniquePositiveIds(values: unknown): number[] {
  const ids = Array.isArray(values) ? values : [];
  return [...new Set(
    ids
      .map((value) => Number(value))
      .filter((value) => Number.isSafeInteger(value) && value > 0)
  )].sort((a, b) => a - b);
}

export function normaliseTroyMatchDataBundleRequest(
  request: TroyMatchDataBundleRequest | null | undefined
): Required<TroyMatchDataBundleRequest> {
  return {
    oddsEventIds: uniquePositiveIds(request?.oddsEventIds),
    leagueIds: uniquePositiveIds(request?.leagueIds),
    ratingEventId: uniquePositiveIds([request?.ratingEventId])[0] ?? 0,
    playerId: uniquePositiveIds([request?.playerId])[0] ?? 0
  };
}

export function troyMatchDataBundleIsEmpty(request: TroyMatchDataBundleRequest | null | undefined): boolean {
  const normalised = normaliseTroyMatchDataBundleRequest(request);
  return normalised.oddsEventIds.length === 0 &&
    normalised.leagueIds.length === 0 &&
    !(normalised.ratingEventId > 0 && normalised.playerId > 0);
}

export function troyMatchDataBundleSearchParams(
  request: TroyMatchDataBundleRequest
): URLSearchParams {
  const normalised = normaliseTroyMatchDataBundleRequest(request);
  const params = new URLSearchParams();
  params.set("bundle", "1");
  if (normalised.oddsEventIds.length > 0) {
    params.set("odds_event_ids", normalised.oddsEventIds.join(","));
    params.set("include_odds_rows", "1");
  }
  if (normalised.leagueIds.length > 0) {
    params.set("league_ids", normalised.leagueIds.join(","));
  }
  if (normalised.ratingEventId > 0 && normalised.playerId > 0) {
    params.set("rating_event_id", String(normalised.ratingEventId));
    params.set("player_id", String(normalised.playerId));
  }
  return params;
}

export function parseTroyMatchDataBundle(payload: any): TroyMatchDataBundle | null {
  if (!payload || payload.ok !== true) return null;
  const oddsRowsByEventId =
    payload.oddsRowsByEventId && typeof payload.oddsRowsByEventId === "object"
      ? payload.oddsRowsByEventId
      : null;
  const leaguesById =
    payload.leaguesById && typeof payload.leaguesById === "object"
      ? payload.leaguesById
      : null;
  if (payload.bundle !== true && !oddsRowsByEventId && !leaguesById) {
    return null;
  }
  return {
    oddsRowsByEventId: oddsRowsByEventId ?? {},
    leaguesById: leaguesById ?? {},
    rating: typeof payload.rating === "number" ? payload.rating : null,
    ratingEventId: Number(payload.ratingEventId) || 0,
    playerId: Number(payload.playerId) || 0
  };
}

export function bundleOddsRows(bundle: TroyMatchDataBundle | null, eventId: number): any | undefined {
  if (!bundle) return undefined;
  if (Object.prototype.hasOwnProperty.call(bundle.oddsRowsByEventId, String(eventId))) {
    return bundle.oddsRowsByEventId[String(eventId)] ?? null;
  }
  return undefined;
}

export function bundleLeague(bundle: TroyMatchDataBundle | null, leagueId: number): any | undefined {
  if (!bundle) return undefined;
  if (Object.prototype.hasOwnProperty.call(bundle.leaguesById, String(leagueId))) {
    return bundle.leaguesById[String(leagueId)] ?? null;
  }
  return undefined;
}

export function bundleRating(
  bundle: TroyMatchDataBundle | null,
  eventId: number,
  playerId: number
): number | null | undefined {
  if (!bundle) return undefined;
  if (bundle.ratingEventId && bundle.ratingEventId !== eventId) return undefined;
  if (bundle.playerId && bundle.playerId !== playerId) return undefined;
  if (!bundle.ratingEventId && !bundle.playerId && bundle.rating === null) return undefined;
  return bundle.rating;
}
