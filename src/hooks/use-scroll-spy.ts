"use client";

import { useEffect, useState } from "react";

/** Tracks which section id is currently in view (for the sticky section chips). */
export function useScrollSpy(sectionIds: string[], offsetPx = 120): string {
  const [active, setActive] = useState(sectionIds[0] ?? "");

  useEffect(() => {
    function onScroll() {
      let current = sectionIds[0] ?? "";
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= offsetPx) current = id;
      }
      setActive(current);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionIds.join(","), offsetPx]);

  return active;
}
