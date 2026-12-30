export const FOOTER_LINKS = [
  { href: "/", label: "Home" },
  { href: "/matches", label: "Matches" },
  { href: "/schedule", label: "Schedule" },
  { href: "/stats", label: "Season" },
  { href: "/ireland", label: "Ireland" },
  { href: "/faq", label: "FAQ" },
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy" }
] as const;

function normalizeFooterPath(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

export function isCurrentFooterPage(pathname: string, href: string) {
  return normalizeFooterPath(pathname) === normalizeFooterPath(href);
}

export function footerNavLinks(pathname: string) {
  return FOOTER_LINKS.filter((link) => link.href === "/" || !isCurrentFooterPage(pathname, link.href));
}
