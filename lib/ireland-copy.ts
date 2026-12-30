export const CROATIA_FIRST_LEG_ID = 655486;
export const CROATIA_SECOND_LEG_ID = 655499;
export const CROATIA_SPOTLIGHT_EXPIRES_AT = "2027-04-01T00:00:00.000Z";

export const IRELAND_RECAP_MATCHES = [
  { id: 212588, label: "Kosovo 1–0 Ireland" },
  { id: 212616, label: "Israel 0–3 Ireland" },
  { id: 212640, label: "Ireland 2–2 Austria" },
  { id: 212668, label: "Ireland 1–1 Israel" },
  { id: 212708, label: "Austria 1–0 Ireland" },
  { id: 212733, label: "Ireland 3–0 Kosovo" }
] as const;

export function croatiaSpotlightActive(options: {
  now?: number;
  secondLegFinished: boolean;
}): boolean {
  if (options.secondLegFinished) return false;
  return (options.now ?? Date.now()) < Date.parse(CROATIA_SPOTLIGHT_EXPIRES_AT);
}
