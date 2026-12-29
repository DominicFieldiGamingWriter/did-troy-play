import Link from "next/link";
import styles from "./seo-pages.module.css";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/matches", label: "Matches" },
  { href: "/schedule", label: "Schedule" },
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
          <Link href={link.href}>{link.label}</Link>
          {index < LINKS.length - 1 ? (
            <span className={styles.navSep} aria-hidden="true">
              ·
            </span>
          ) : null}
        </span>
      ))}
    </nav>
  );
}
