export const FOOTER_LINKS = [
  { href: "/", label: "Home" },
  { href: "/matches", label: "Matches" },
  { href: "/schedule", label: "Schedule" },
  { href: "/stats", label: "Season" },
  { href: "/faq", label: "FAQ" },
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy" }
] as const;

export function isCurrentFooterPage(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function footerNavLinks(pathname: string) {
  return FOOTER_LINKS.filter((link) => link.href === "/" || !isCurrentFooterPage(pathname, link.href));
}
