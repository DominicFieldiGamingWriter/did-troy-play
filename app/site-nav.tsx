import Link from "next/link";
import styles from "./seo-pages.module.css";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/matches", label: "Matches" },
  { href: "/stats", label: "Season stats" },
  { href: "/faq", label: "FAQ" },
  { href: "/about", label: "About Troy" },
  { href: "/privacy", label: "Privacy" }
] as const;

export default function SiteNav() {
  return (
    <nav className={styles.nav} aria-label="Site sections">
      {LINKS.map((link, index) => (
        <span className={styles.navItem} key={link.href}>
          {index > 0 ? (
            <span className={styles.navSep} aria-hidden="true">
              ·
            </span>
          ) : null}
          <Link href={link.href}>{link.label}</Link>
        </span>
      ))}
    </nav>
  );
}
