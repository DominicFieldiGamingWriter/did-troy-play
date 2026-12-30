import type { ReactNode } from "react";
import styles from "./cta-arrow.module.css";

function withoutTrailingArrow(children: ReactNode): ReactNode {
  if (typeof children !== "string") return children;
  return children.replace(/\s*→\s*$/u, "");
}

export default function CtaLabel({ children }: { children: ReactNode }) {
  return (
    <span className={styles.ctaLabel}>
      {withoutTrailingArrow(children)}
      {" "}
      <span className={styles.ctaArrow}>→</span>
    </span>
  );
}
