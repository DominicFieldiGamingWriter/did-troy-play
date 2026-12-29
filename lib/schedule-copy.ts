export const JANUARY_SPOTLIGHT_EXPIRES_AT = "2027-02-09T00:00:00.000Z";
export const SEVILLA_FIXTURE_DATE = "2027-02-07";
export const CHAMPIONS_LEAGUE_NOTE_EXPIRES_AT = "2027-01-28T00:00:00.000Z";
export const COPA_DEL_REY_NOTE_EXPIRES_AT = "2027-01-08T00:00:00.000Z";

export function januarySpotlightActive(
  fixtures: Array<{ home: string; away: string; kickoff: string | null; status?: string }>,
  now = Date.now()
): boolean {
  if (now >= Date.parse(JANUARY_SPOTLIGHT_EXPIRES_AT)) return false;
  const sevilla = fixtures.find((fixture) =>
    /betis/i.test(`${fixture.home} ${fixture.away}`) &&
    /sevilla/i.test(`${fixture.home} ${fixture.away}`) &&
    String(fixture.kickoff ?? "").startsWith("2027-02")
  );
  if (sevilla && /finished|complete|ft/.test(String(sevilla.status ?? ""))) return false;
  return true;
}

export function comingUpCopy(
  fixtures: Array<{ name: string; kickoffLabel: string }>
): string | null {
  const next = fixtures.slice(0, 3);
  if (next.length === 0) return null;
  const listed = next.map((fixture) => `${fixture.name} (${fixture.kickoffLabel})`).join("; ");
  return `Coming up for Troy: ${listed}.`;
}
