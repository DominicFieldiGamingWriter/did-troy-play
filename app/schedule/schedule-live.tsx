"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import styles from "../seo-pages.module.css";

type Filter = "all" | "club" | "national";

const ScheduleFilterContext = createContext<{
  filter: Filter;
  setFilter: (value: Filter) => void;
}>({ filter: "all", setFilter: () => undefined });

export default function ScheduleLive({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = window.setInterval(refreshIfVisible, 60_000);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [router]);

  return (
    <ScheduleFilterContext.Provider value={{ filter, setFilter }}>
      {children}
    </ScheduleFilterContext.Provider>
  );
}

export function ScheduleFilterPills() {
  const { filter, setFilter } = useContext(ScheduleFilterContext);
  return (
    <div className={styles.scheduleFilters} role="group" aria-label="Filter fixtures">
      {([
        ["all", "All"],
        ["club", "Real Betis"],
        ["national", "Republic of Ireland"]
      ] as const).map(([value, label]) => (
        <button
          key={value}
          type="button"
          className={filter === value ? styles.scheduleFilterActive : styles.scheduleFilter}
          aria-pressed={filter === value}
          onClick={() => setFilter(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function ScheduleFixtureRow({
  teamType,
  children
}: {
  teamType: "club" | "national";
  children: ReactNode;
}) {
  const { filter } = useContext(ScheduleFilterContext);
  const hidden = filter !== "all" && filter !== teamType;
  return (
    <tr hidden={hidden} data-team-type={teamType}>
      {children}
    </tr>
  );
}
