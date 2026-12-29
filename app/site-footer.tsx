import FooterNav from "./footer-nav";
import styles from "./mockup/mockup.module.css";
import { getTroyTranslation } from "../lib/troy-language";

export default function SiteFooter() {
  const t = (key: string) => getTroyTranslation("en-uk", key);

  return (
    <footer className={`${styles.panel} ${styles.footer}`}>
      <div className={styles.footerLayout}>
        <div className={styles.footerCopy}>
          <div className={styles.footerFacebookRow}>
            <span className={styles.footerFacebookIcon} aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 448 512" focusable="false">
                <path fill="#1877F2" d="M400 32H48C21.5 32 0 53.5 0 80v352c0 26.5 21.5 48 48 48h137.3V327.7h-63V256h63v-54.6c0-62.1 37-96.5 93.7-96.5 27.1 0 55.5 4.8 55.5 4.8v61h-31.3c-30.8 0-40.4 19.1-40.4 38.7V256h68.8l-11 71.7h-57.8V480H400c26.5 0 48-21.5 48-48V80c0-26.5-21.5-48-48-48z"/>
              </svg>
            </span>
            <span className={styles.footerFacebookText}>{t("followFacebook")}</span>
          </div>
          <div className={styles.footerBottom}>
            <p className={styles.footerResponsible}>
              <strong>{t("responsibleBetting")}</strong>
            </p>
            <p className={styles.footerCopyright}>
              <strong>Copyright © 2026 Did Troy Play. {t("copyright")}</strong>
            </p>
            <FooterNav />
          </div>
        </div>
      </div>
    </footer>
  );
}
