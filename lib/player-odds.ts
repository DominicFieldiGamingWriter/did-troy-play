export const PLAYER_ODDS_MARKET_KEYS = [
  "first_goalscorer",
  "anytime_goalscorer",
  "to_be_booked",
  "player_to_assist"
] as const;

export type PlayerOddsMarketKey = (typeof PLAYER_ODDS_MARKET_KEYS)[number];

export type PlayerOddsPrices = Record<PlayerOddsMarketKey, number | null>;

function numericPrice(value: unknown): number | null {
  const price = Number(value);
  return Number.isFinite(price) && price > 0 ? price : null;
}

function marketPrice(market: unknown): number | null {
  if (market === null || market === undefined) return null;
  if (typeof market === "object") {
    return numericPrice((market as { price?: unknown }).price);
  }
  return numericPrice(market);
}

export function parsePlayerOdds(playerOdds: unknown): PlayerOddsPrices {
  const markets =
    playerOdds && typeof playerOdds === "object"
      ? (playerOdds as { markets?: unknown }).markets
      : null;
  const source =
    markets && typeof markets === "object"
      ? (markets as Record<string, unknown>)
      : {};

  return {
    first_goalscorer: marketPrice(source.first_goalscorer),
    anytime_goalscorer: marketPrice(source.anytime_goalscorer),
    to_be_booked: marketPrice(source.to_be_booked),
    player_to_assist: marketPrice(source.player_to_assist)
  };
}

export function formatPlayerOddsPrice(value: unknown): string {
  const price = numericPrice(value);
  return price !== null ? price.toFixed(2) : "N/A";
}
