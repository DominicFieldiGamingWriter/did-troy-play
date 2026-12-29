"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FOOTER_LINKS, isCurrentFooterPage } from "../lib/footer-nav";
import styles from "./mockup/mockup.module.css";

export default function FooterNav() {
  const pathname = usePathname() ?? "";
  const links = FOOTER_LINKS.filter((link) => !isCurrentFooterPage(pathname, link.href));
  if (links.length === 0) return null;

  return (
    <nav className={styles.footerNav} aria-label="Footer">
      {links.map((link) => (
        <Link href={link.href} key={link.href}>{link.label}</Link>
      ))}
    </nav>
  );
}
