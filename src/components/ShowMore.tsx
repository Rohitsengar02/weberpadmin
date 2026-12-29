"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Draws a long list a screenful at a time. Put `end` straight after the list:
 * the next rows are added before the reader reaches it.
 */
export function useShowMore<T>(items: T[], step = 30) {
  const [count, setCount] = useState(step);
  // State, not a ref: the list may first appear when its tab is opened
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  const more = count < items.length;
  // Grows faster the further down the reader goes, so jumping to the end is quick
  const add = useCallback(() => setCount(value => value + Math.max(step, value >> 1)), [step]);

  useEffect(() => {
    if (!more || !sentinel) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) add(); }, { rootMargin: "1000px" });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [more, count, add, sentinel]);

  return [more ? items.slice(0, count) : items, more ? <div ref={setSentinel} className="h-px" aria-hidden="true" /> : null] as const;
}
