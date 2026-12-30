const IRISH_ZONE = "Europe/Dublin";

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function irishTimeZoneAbbrev(value: string): "GMT" | "IST" {
  const parsed = parseDate(value);
  if (!parsed) return "GMT";
  const name = new Intl.DateTimeFormat("en-IE", {
    timeZone: IRISH_ZONE,
    timeZoneName: "short"
  }).formatToParts(parsed).find((part) => part.type === "timeZoneName")?.value ?? "";
  if (/IST|GMT\+1|UTC\+1|\+01/i.test(name)) return "IST";
  const hour = Number(new Intl.DateTimeFormat("en-GB", {
    timeZone: IRISH_ZONE,
    hour: "2-digit",
    hour12: false
  }).format(parsed));
  const utcHour = parsed.getUTCHours();
  return hour === (utcHour + 1) % 24 ? "IST" : "GMT";
}

export function formatIrishLongDate(value: string): string {
  const parsed = parseDate(value);
  if (!parsed) return "";
  const parts = new Intl.DateTimeFormat("en-IE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: IRISH_ZONE
  }).formatToParts(parsed);
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  return `${weekday}, ${day} ${month} ${year}`;
}

export function formatIrishDate(value: string): string {
  const parsed = parseDate(value);
  if (!parsed) return "";
  const parts = new Intl.DateTimeFormat("en-IE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: IRISH_ZONE
  }).formatToParts(parsed);
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  return `${weekday}, ${day} ${month} ${year}`;
}

export function formatIrishClock(value: string): string {
  const parsed = parseDate(value);
  if (!parsed) return "";
  return new Intl.DateTimeFormat("en-IE", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: IRISH_ZONE
  }).format(parsed);
}

export function formatIrishKickoff(value: string | null | undefined, confirmed: boolean): string {
  if (!value || !parseDate(value)) return confirmed ? "" : "Kick-off TBC";
  const date = formatIrishDate(value);
  if (!confirmed) return `${date} · Kick-off TBC`;
  return `${date} · ${formatIrishClock(value)} Irish time (${irishTimeZoneAbbrev(value)})`;
}

export function formatIrishUpdatedAt(value: string | null | undefined): string {
  if (!value || !parseDate(value)) return "";
  return `${formatIrishDate(value)} · ${formatIrishClock(value)} Irish time (${irishTimeZoneAbbrev(value)})`;
}
