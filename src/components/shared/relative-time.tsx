"use client";

import { useEffect, useState } from "react";
import { relativeTime } from "@/lib/format";

/** Live-updating relative timestamp. suppressHydrationWarning: server and
 * client render moments differ by design. */
export function RelativeTime({
  iso,
  className,
}: {
  iso: string;
  className?: string;
}) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {relativeTime(iso)}
    </time>
  );
}
