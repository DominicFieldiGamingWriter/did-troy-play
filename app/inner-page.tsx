import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import SiteFooter from "./site-footer";
import SiteNav from "./site-nav";
import mockup from "./mockup/mockup.module.css";
import styles from "./seo-pages.module.css";
import { jsonLdScript } from "../lib/json-ld";
import { getTroyLatestPlayed } from "../lib/troy-latest-status";

export default async function InnerPage({
  jsonLd,
  children
}: {
  jsonLd?: unknown[];
  children: ReactNode;
}) {
  const latestPlayed = await getTroyLatestPlayed();

  return (
    <main className={mockup.root} lang="en-IE">
      <div className={mockup.shell}>
        {jsonLd?.map((item, index) => (
          <script
            key={index}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: jsonLdScript(item) }}
          />
        ))}
        <header className={mockup.siteHeader}>
          <p className={mockup.brandTitle}>
            <Link className={mockup.brandHomeLink} href="/">
              DID <span>TROY</span> PLAY?
            </Link>
          </p>
          {latestPlayed !== null && (
            <div className={mockup.playerHeaderStatus}>
              <Image
                className={mockup.playerImage}
                src={latestPlayed ? "/troy-happy.webp" : "/troy-serious.webp"}
                alt={latestPlayed ? "Happy Troy Parrott" : "Serious Troy Parrott"}
                width={126}
                height={126}
                preload
              />
              <div className={latestPlayed ? mockup.answerPillYes : mockup.answerPillNo}>
                {latestPlayed ? "YES" : "NO"}
              </div>
            </div>
          )}
        </header>
        <SiteNav />
        <section className={mockup.panel}>{children}</section>
        <p className={styles.backLink}>
          <Link href="/">Back to the latest result</Link>
        </p>
        <div className={mockup.pageSections}>
          <SiteFooter />
        </div>
      </div>
    </main>
  );
}
