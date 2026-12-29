"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { footerNavLinks } from "../lib/footer-nav";
import styles from "./mockup/mockup.module.css";

export default function FooterNav() {
  const pathname = usePathname() ?? "";
  const links = footerNavLinks(pathname);
  if (links.length === 0) return null;

  return (
    <nav className={styles.footerNav} aria-label="Footer">
      {links.map((link) => (
        <Link
          href={link.href}
          key={link.href}
          onClick={
            link.href === "/" && pathname === "/"
              ? (event) => {
                  event.preventDefault();
                  window.scrollTo({ top: 0, left: 0 });
                }
              : undefined
          }
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
