import { incidentAssistMatchesPlayer } from "./assist-match.ts";
import type { MatchRecord } from "./match-record";

function isIrelandSeniorTeam(name: string): boolean {
  const normalised = name.trim().toLowerCase().replace(/[^a-z]+/g, " ").trim();
  return normalised === "ireland" || normalised === "republic of ireland" || normalised === "ireland republic";
}

export const APPEARANCE_VERSION = 3;
export const TROY_BETIS_START_ISO = "2026-08-20T00:00:00.000Z";
export const TROY_AZ_START_ISO = "2026-07-01T00:00:00.000Z";
export const TROY_AZ_END_ISO = "2026-08-20T00:00:00.000Z";

export type TeamSource = {
  teamId: number;
  teamName: string;
  teamType: "club" | "previous_club" | "national";
};

export type AppearanceClassification = {
  listed: boolean;
  started: boolean;
  played: boolean;
  minutes: number | null;
  type: string;
  summary: string;
};

const YOUTH_OR_RESERVE_PATTERN =
  /(?:^|\b)(?:u\s?\d{2}|under\s?\d{2}|jong|youth|academy|reserves?|castilla|b team|ii)(?:\b|$)/i;

function positiveId(value: any): number {
  const id = Number(value?.id ?? value?.team_id ?? value?.player_id ?? value);
  return Number.isSafeInteger(id) && id > 0 ? id : 0;
}

function teamNameOf(value: any): string {
  return String(value?.name ?? value?.team_name ?? value ?? "").trim();
}

function playerIdOf(value: any): number {
  return positiveId(value?.player?.id ?? value?.player_id ?? value?.id ?? value);
}

function numericMinute(value: any): number | null {
  const minute = Number(value);
  return Number.isFinite(minute) && minute >= 0 && minute <= 130 ? minute : null;
}

export function isYouthOrReserveTeamName(name: string): boolean {
  return YOUTH_OR_RESERVE_PATTERN.test(String(name ?? "").trim());
}

export function previousClubCandidates(player: any, currentTeamId: number): TeamSource[] {
  const raw = [
    player?.parent_team,
    player?.parentTeam,
    player?.loan_from,
    player?.loanFrom,
    player?.previous_team,
    player?.previousTeam,
    player?.from_team,
    ...(Array.isArray(player?.teams) ? player.teams : []),
    ...(Array.isArray(player?.transfers) ? player.transfers.map((item: any) => item?.from_team ?? item?.from ?? item?.team) : [])
  ];
  const found = new Map<number, TeamSource>();
  for (const item of raw) {
    const teamId = positiveId(item);
    const teamName = teamNameOf(item);
    if (!teamId || teamId === currentTeamId) continue;
    if (isYouthOrReserveTeamName(teamName)) continue;
    found.set(teamId, { teamId, teamName, teamType: "previous_club" });
  }
  return [...found.values()];
}

export function selectSeniorClubTeam(teams: any[], preferredName: string): { teamId: number; teamName: string } | null {
  const preferred = preferredName.trim().toLowerCase();
  const ranked = (Array.isArray(teams) ? teams : [])
    .map((team) => ({ teamId: positiveId(team), teamName: teamNameOf(team) }))
    .filter((team) => team.teamId > 0 && team.teamName && !isYouthOrReserveTeamName(team.teamName));

  const exact = ranked.find((team) => team.teamName.toLowerCase() === preferred);
  if (exact) return exact;

  const contains = ranked.find((team) => {
    const name = team.teamName.toLowerCase();
    return name.includes(preferred) || preferred.includes(name);
  });
  return contains ?? ranked[0] ?? null;
}

function collectLineupSides(node: any, sides: any[] = [], seen = new Set<any>()): any[] {
  if (!node || typeof node !== "object" || seen.has(node)) return sides;
  seen.add(node);
  if (Array.isArray(node)) {
    for (const item of node) collectLineupSides(item, sides, seen);
    return sides;
  }
  const hasStarters = Array.isArray(node.players) || Array.isArray(node.starting_xi) || Array.isArray(node.startXI) || Array.isArray(node.lineup);
  const hasBench = Array.isArray(node.substitutes) || Array.isArray(node.bench);
  if (hasStarters || hasBench) sides.push(node);
  for (const child of Object.values(node)) {
    if (child && typeof child === "object") collectLineupSides(child, sides, seen);
  }
  return sides;
}

function startersOf(side: any): any[] {
  const list = side?.starting_xi ?? side?.startXI ?? side?.players ?? side?.lineup ?? [];
  return Array.isArray(list) ? list : [];
}

function substitutesOf(side: any): any[] {
  const list = side?.substitutes ?? side?.bench ?? [];
  return Array.isArray(list) ? list : [];
}

function missingOf(side: any): any[] {
  const list = side?.missing_players ?? side?.sidelined ?? side?.unavailable ?? [];
  return Array.isArray(list) ? list : [];
}

function playerInList(list: any[], playerId: number): boolean {
  return list.some((player) => playerIdOf(player) === playerId);
}

function uniquePlayerCount(list: any[]): number {
  return new Set(list.map((player) => playerIdOf(player)).filter((id) => id > 0)).size;
}

function isCompleteTeamSheet(side: any): boolean {
  const starters = startersOf(side);
  const substitutes = substitutesOf(side);
  return uniquePlayerCount(starters) === 11 && Array.isArray(side?.substitutes ?? side?.bench) && substitutes.length >= 1;
}

function sideTeamId(side: any): number {
  return positiveId(side?.team_id ?? side?.teamId ?? side?.team?.id ?? side?.team?.team_id);
}

function sideTeamName(side: any): string {
  return String(side?.team?.name ?? side?.team_name ?? side?.teamName ?? "").trim().toLowerCase();
}

function minutesFromStats(playerStats: any[], playerId: number): number | null {
  const visit = (node: any, depth = 0): number | null => {
    if (!node || depth > 6) return null;
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = visit(item, depth + 1);
        if (found !== null) return found;
      }
      return null;
    }
    if (typeof node !== "object") return null;
    if (playerIdOf(node) === playerId || playerIdOf(node?.player) === playerId) {
      const candidates = [
        node?.minutes,
        node?.minutes_played,
        node?.statistics?.[0]?.minutes,
        node?.statistics?.[0]?.games?.minutes,
        node?.games?.minutes,
        node?.stats?.minutes
      ];
      for (const candidate of candidates) {
        const value = Number(candidate);
        if (Number.isFinite(value) && value >= 0 && value <= 130) return value;
      }
    }
    for (const child of Object.values(node)) {
      if (child && typeof child === "object") {
        const found = visit(child, depth + 1);
        if (found !== null) return found;
      }
    }
    return null;
  };
  return visit(playerStats);
}

function incidentType(incident: any): string {
  return String(incident?.type ?? incident?.event_type ?? incident?.incident_type ?? "").trim().toLowerCase();
}

function incidentMinute(incident: any): number | null {
  return numericMinute(incident?.minute ?? incident?.time ?? incident?.elapsed);
}

function isSubstitution(incident: any): boolean {
  const type = incidentType(incident);
  return type.includes("substitution") || type === "subst" || type === "sub";
}

function isGoalIncident(incident: any): boolean {
  return incidentType(incident).includes("goal");
}

function isCardIncident(incident: any): boolean {
  const type = incidentType(incident);
  return type.includes("card") || Boolean(incident?.card_type) || incident?.is_red_card === true;
}

function isRedCard(incident: any): boolean {
  if (incident?.is_red_card === true) return true;
  const type = String(incident?.card_type ?? incident?.subtype ?? incidentType(incident)).toLowerCase();
  return type.includes("red") || type.includes("second");
}

function incidentPlayerIds(incident: any): number[] {
  return [
    incident?.player_id,
    incident?.player?.id,
    incident?.assist_id,
    incident?.assist?.id,
    incident?.player_in_id,
    incident?.player_in?.id,
    incident?.player_out_id,
    incident?.player_out?.id
  ].map((value) => Number(value)).filter((value) => Number.isSafeInteger(value) && value > 0);
}

function playerHasContribution(incidents: any[], playerId: number, playerName = ""): boolean {
  return incidents.some((incident) => {
    const assisted = incidentAssistMatchesPlayer(incident, playerId, playerName);
    if (
      !assisted &&
      !incidentPlayerIds(incident).includes(playerId) &&
      Number(incident?.player_id) !== playerId &&
      Number(incident?.assist_id) !== playerId
    ) {
      return false;
    }
    if (isSubstitution(incident)) {
      return Number(incident?.player_in_id ?? incident?.player_in?.id) === playerId
        || Number(incident?.player_out_id ?? incident?.player_out?.id) === playerId;
    }
    return isGoalIncident(incident) || isCardIncident(incident);
  });
}

export function formatAppearanceLabel(options: {
  played: boolean;
  started: boolean | null;
  minutes: number | null;
  goals?: number;
  assists?: number;
  statusType: string;
}): string {
  if (!options.played) {
    if (options.statusType === "unused_substitute") return "Unused substitute";
    if (options.statusType === "not_selected") return "Not in the squad";
    if (options.statusType === "injured") return "Injured";
    if (options.statusType === "suspended") return "Suspended";
    return "Status unknown";
  }

  const role = options.started ? "Started" : "Came off the bench";
  const minutes = options.minutes !== null && options.minutes !== undefined ? `${options.minutes} mins` : "minutes unknown";
  const extras = [
    options.goals ? `${options.goals} goal${options.goals === 1 ? "" : "s"}` : null,
    options.assists ? `${options.assists} assist${options.assists === 1 ? "" : "s"}` : null
  ].filter(Boolean);
  return extras.length ? `${role} · ${minutes}, ${extras.join(", ")}` : `${role} · ${minutes}`;
}

export function deriveAppearanceMinutes(options: {
  played: boolean;
  started: boolean;
  statsMinutes: number | null;
  subbedOnMinute: number | null;
  subbedOffMinute: number | null;
  sentOffMinute: number | null;
  matchLength?: number;
}): number | null {
  if (!options.played) return 0;
  if (options.statsMinutes !== null) return options.statsMinutes;

  const matchLength = options.matchLength ?? 90;
  const endCandidates = [options.subbedOffMinute, options.sentOffMinute, matchLength]
    .filter((value): value is number => value !== null && Number.isFinite(value));
  const endMinute = endCandidates.length ? Math.min(...endCandidates) : matchLength;

  if (options.started) return endMinute;
  if (options.subbedOnMinute !== null) return Math.max(0, endMinute - options.subbedOnMinute);
  return matchLength;
}

export function classifyAppearance(
  lineups: any,
  playerStats: any[],
  incidents: any[],
  playerId: number,
  options: { trackedTeamId?: number; trackedTeamName?: string; playerName?: string } = {}
): AppearanceClassification {
  const sides = collectLineupSides(lineups);
  const trackedTeamId = Number(options.trackedTeamId) || 0;
  const trackedTeamName = String(options.trackedTeamName ?? "").trim().toLowerCase();
  const relevantSides = sides.filter((side) => {
    if (trackedTeamId && sideTeamId(side)) return sideTeamId(side) === trackedTeamId;
    if (trackedTeamName && sideTeamName(side)) return sideTeamName(side) === trackedTeamName;
    return true;
  });
  const sidesToScan = relevantSides.length ? relevantSides : sides;

  let listed = false;
  let started = false;
  let onBench = false;
  let absence = "";
  let completeSheet = false;

  for (const side of sidesToScan) {
    const starters = startersOf(side);
    const substitutes = substitutesOf(side);
    if (playerInList(starters, playerId)) {
      listed = true;
      started = true;
    }
    if (playerInList(substitutes, playerId)) {
      listed = true;
      onBench = true;
    }
    const missingHit = missingOf(side).find((player) => playerIdOf(player) === playerId);
    if (missingHit) {
      absence = String(missingHit?.reason ?? missingHit?.type ?? missingHit?.status ?? missingHit?.injury ?? "").toLowerCase();
    }
    if (isCompleteTeamSheet(side)) completeSheet = true;
  }

  const subOn = incidents.find((incident) => isSubstitution(incident) && Number(incident?.player_in_id ?? incident?.player_in?.id) === playerId);
  const subOff = incidents.find((incident) => isSubstitution(incident) && Number(incident?.player_out_id ?? incident?.player_out?.id) === playerId);
  const redCard = incidents.find((incident) => isCardIncident(incident) && isRedCard(incident) && (
    Number(incident?.player_id ?? incident?.player?.id) === playerId
  ));
  const statsMinutes = minutesFromStats(Array.isArray(playerStats) ? playerStats : [playerStats], playerId);
  const contribution = playerHasContribution(incidents, playerId, options.playerName);
  const played = started || Boolean(subOn) || (statsMinutes !== null && statsMinutes > 0) || contribution;

  if (played) {
    const inferredStart = started || (!onBench && !subOn);
    const minutes = deriveAppearanceMinutes({
      played: true,
      started: inferredStart,
      statsMinutes,
      subbedOnMinute: incidentMinute(subOn),
      subbedOffMinute: incidentMinute(subOff),
      sentOffMinute: incidentMinute(redCard)
    });
    const type = inferredStart ? "started" : "substitute";
    return {
      listed: true,
      started: inferredStart,
      played: true,
      minutes,
      type,
      summary: formatAppearanceLabel({
        played: true,
        started: inferredStart,
        minutes,
        statusType: type
      })
    };
  }

  if (absence.includes("injur")) {
    return { listed: false, started: false, played: false, minutes: 0, type: "injured", summary: "Injured" };
  }
  if (absence.includes("suspend")) {
    return { listed: false, started: false, played: false, minutes: 0, type: "suspended", summary: "Suspended" };
  }
  if (listed || onBench) {
    return { listed: true, started: false, played: false, minutes: 0, type: "unused_substitute", summary: "Unused substitute" };
  }
  if (completeSheet) {
    return { listed: false, started: false, played: false, minutes: 0, type: "not_selected", summary: "Not in the squad" };
  }
  return { listed: false, started: false, played: false, minutes: 0, type: "status_unknown", summary: "Status unknown" };
}

export function isTroyClubWindowMatch(trackedTeam: string, kickoff: string): boolean {
  const kickoffMs = Date.parse(kickoff);
  if (!Number.isFinite(kickoffMs)) return false;
  const team = trackedTeam.trim().toLowerCase();
  if (team.includes("betis")) return kickoffMs >= Date.parse(TROY_BETIS_START_ISO);
  if (team.includes("alkmaar") || team === "az" || team.startsWith("az ")) {
    return kickoffMs >= Date.parse(TROY_AZ_START_ISO) && kickoffMs < Date.parse(TROY_AZ_END_ISO);
  }
  return true;
}

export function isSeniorIrelandArchiveRecord(record: Pick<MatchRecord, "trackedTeam" | "home" | "away"> | null | undefined): boolean {
  if (!record) return false;
  return isIrelandSeniorTeam(String(record.trackedTeam ?? "")) ||
    isIrelandSeniorTeam(String(record.home ?? "")) ||
    isIrelandSeniorTeam(String(record.away ?? ""));
}

export function retainSeasonArchiveRecords(
  records: MatchRecord[],
  seasonStartMs: number,
  clubLimit = 80
): MatchRecord[] {
  const ireland = records.filter((record) => isSeniorIrelandArchiveRecord(record));
  const club = records
    .filter((record) => !isSeniorIrelandArchiveRecord(record) && Date.parse(record.kickoff) >= seasonStartMs)
    .slice(0, Math.max(0, clubLimit));
  const retained = new Map<number, MatchRecord>();
  for (const record of [...ireland, ...club]) retained.set(record.id, record);
  return [...retained.values()].sort((a, b) => Date.parse(b.kickoff) - Date.parse(a.kickoff));
}

export function pruneSeasonArchive(records: MatchRecord[], sources: TeamSource[]): MatchRecord[] {
  const currentClub = sources.find((source) => source.teamType === "club")?.teamName ?? "";
  const previousClubs = new Set(
    sources.filter((source) => source.teamType === "previous_club").map((source) => source.teamName.toLowerCase())
  );

  return records.filter((record) => {
    if (!isTroyClubWindowMatch(record.trackedTeam, record.kickoff)) return false;
    if (previousClubs.has(record.trackedTeam.toLowerCase()) && currentClub && record.trackedTeam !== currentClub) {
      return isTroyClubWindowMatch(record.trackedTeam, record.kickoff);
    }
    return true;
  });
}

export function needsAppearanceRewrite(record: MatchRecord | null | undefined): boolean {
  if (!record) return true;
  return Number(record.appearanceVersion ?? 0) < APPEARANCE_VERSION;
}

export function needsOpponentRewrite(record: MatchRecord | null | undefined): boolean {
  if (!record) return true;
  return !String(record.opponent ?? "").trim();
}
