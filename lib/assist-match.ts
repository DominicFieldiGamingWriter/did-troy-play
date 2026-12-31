export const TROY_PLAYER_ID = 5487;
export const TROY_PLAYER_NAME = "Troy Parrott";

function positiveId(value: unknown): number {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : 0;
}

export function defaultPlayerName(playerId: number, playerName = ""): string {
  const named = String(playerName ?? "").trim();
  if (named) return named;
  return playerId === TROY_PLAYER_ID ? TROY_PLAYER_NAME : "";
}

export function normalisePlayerName(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function abbreviatedPlayerName(normalisedFullName: string): string {
  const parts = normalisedFullName.split(" ").filter(Boolean);
  if (parts.length < 2) return "";
  return `${parts[0][0]} ${parts[parts.length - 1]}`;
}

export function playerNameMatches(candidate: unknown, playerName: string): boolean {
  const actual = normalisePlayerName(candidate);
  const expected = normalisePlayerName(playerName);
  if (!actual || !expected) return false;
  if (actual === expected) return true;
  const abbreviated = abbreviatedPlayerName(expected);
  return Boolean(abbreviated) && actual === abbreviated;
}

export function incidentAssistId(incident: any): number {
  return positiveId(
    incident?.assist_id ??
    incident?.assist?.id ??
    incident?.assistant_id ??
    incident?.assistant?.id
  );
}

export function incidentAssistName(incident: any): string {
  const candidates = [
    incident?.assist_name,
    typeof incident?.assist === "string" ? incident.assist : null,
    incident?.assist?.name,
    incident?.assistant_name,
    typeof incident?.assistant === "string" ? incident.assistant : null,
    incident?.assistant?.name
  ];
  const value = candidates.find((candidate) => typeof candidate === "string" && candidate.trim());
  return typeof value === "string" ? value.trim() : "";
}

export function incidentAssistMatchesPlayer(
  incident: any,
  playerId: number,
  playerName = ""
): boolean {
  if (!incident || incident?.type !== "goal") return false;
  const assistId = incidentAssistId(incident);
  if (assistId > 0) return playerId > 0 && assistId === playerId;
  const name = incidentAssistName(incident);
  const expectedName = defaultPlayerName(playerId, playerName);
  return Boolean(name && expectedName && playerNameMatches(name, expectedName));
}

export function countPlayerAssists(
  incidents: any[],
  playerId: number,
  playerName = ""
): number {
  if (!Array.isArray(incidents) || (!playerId && !defaultPlayerName(playerId, playerName))) return 0;
  return incidents.filter((incident) => incidentAssistMatchesPlayer(incident, playerId, playerName)).length;
}
