"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./seo-pages.module.css";

const FOOTER_LINKS = [
  { href: "/schedule", label: "Schedule" }
] as const;

function isCurrentPage(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function FooterNav() {
  const pathname = usePathname() ?? "";
  const links = FOOTER_LINKS.filter((link) => !isCurrentPage(pathname, link.href));
  if (links.length === 0) return null;

  return (
    <p className={styles.footerNav}>
      {links.map((link, index) => (
        <span key={link.href}>
          {index > 0 ? " · " : null}
          <Link href={link.href}>{link.label}</Link>
        </span>
      ))}
    </p>
  );
}
