import type { Metadata } from "next";
import Link from "next/link";
import InnerPage from "./inner-page";
import styles from "./seo-pages.module.css";

export const metadata: Metadata = {
  title: "Page not found | Did Troy Play",
  robots: { index: false, follow: false }
};

export default function NotFound() {
  return (
    <InnerPage>
      <h1 className={styles.pageTitle}>Page not found</h1>
      <p className={styles.lead}>
        Sorry, we couldn&apos;t find that page. It may have moved, or the link might be out of date.
      </p>
      <p className={styles.lead}>
        <Link href="/">Back to the homepage</Link>
      </p>
    </InnerPage>
  );
}
