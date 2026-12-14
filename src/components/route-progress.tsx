"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * A thin top-of-page progress bar, shown from the moment someone
 * clicks any in-app link until the new page has actually rendered —
 * the "is this working?" feedback the whole app was missing.
 * Hand-rolled (no extra dependency) since Next's App Router has no
 * router-events API; starts optimistically on click (capture phase,
 * before navigation even begins) and finishes when the URL actually
 * changes.
 */
function ProgressBarInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const key = `${pathname}?${searchParams?.toString() ?? ""}`;
  const prevKey = useRef(key);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as HTMLElement)?.closest("a");
      if (!link) return;
      if (link.target === "_blank" || link.hasAttribute("download")) return;
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("http") || href.startsWith("mailto:")) return;
      if (href === window.location.pathname + window.location.search) return;

      setVisible(true);
      setProgress(15);
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = setInterval(() => {
        setProgress((p) => (p < 85 ? p + (85 - p) * 0.12 : p));
      }, 150);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (prevKey.current === key) return;
    prevKey.current = key;
    if (tickRef.current) clearInterval(tickRef.current);
    setProgress(100);
    const t = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 200);
    return () => clearTimeout(t);
  }, [key]);

  if (!visible) return null;
  return (
    <div className="fixed top-0 left-0 z-[100] h-0.5 w-full">
      <div
        className="h-full bg-primary shadow-[0_0_8px_var(--primary)] transition-[width] duration-200 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

export function RouteProgress() {
  return (
    <Suspense fallback={null}>
      <ProgressBarInner />
    </Suspense>
  );
}
