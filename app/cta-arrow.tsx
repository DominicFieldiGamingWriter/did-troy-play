import type { ReactNode } from "react";
import styles from "./cta-arrow.module.css";

function withoutTrailingArrow(children: ReactNode): ReactNode {
  if (typeof children !== "string") return children;
  return children.replace(/\s*→\s*$/u, "");
}

function splitLastWord(text: string) {
  const trimmed = text.trim();
  const splitAt = trimmed.lastIndexOf(" ");
  if (splitAt === -1) return { lead: "", last: trimmed };
  return { lead: trimmed.slice(0, splitAt), last: trimmed.slice(splitAt + 1) };
}

export default function CtaLabel({ children }: { children: ReactNode }) {
  const label = withoutTrailingArrow(children);
  const parts = typeof label === "string" ? splitLastWord(label) : null;

  return (
    <span className={styles.ctaLabel}>
      {parts ? (
        <>
          {parts.lead ? `${parts.lead} ` : null}
          <span className={styles.ctaLastWord}>
            {parts.last}
            {" "}
            <span className={styles.ctaArrow}>→</span>
          </span>
        </>
      ) : (
        <>
          {label}
          {" "}
          <span className={styles.ctaArrow}>→</span>
        </>
      )}
    </span>
  );
}
