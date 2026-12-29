export const FOOTER_LINKS = [
  { href: "/", label: "Home" },
  { href: "/matches", label: "Matches" },
  { href: "/schedule", label: "Schedule" },
  { href: "/stats", label: "Season stats" },
  { href: "/faq", label: "FAQ" },
  { href: "/about", label: "About Troy" },
  { href: "/privacy", label: "Privacy" }
] as const;

export function isCurrentFooterPage(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
