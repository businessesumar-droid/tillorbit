"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Counts up from 0 to `value` over a short duration instead of just
 * popping in — purely cosmetic, never used for anything the user
 * needs to read precisely mid-animation.
 */
export function AnimatedNumber({
  value,
  format,
  durationMs = 600,
}: {
  value: number;
  format: (n: number) => string;
  durationMs?: number;
}) {
  const [display, setDisplay] = useState(0);
  const prevValue = useRef(0);

  useEffect(() => {
    const from = prevValue.current;
    const to = value;
    prevValue.current = value;
    if (from === to) {
      setDisplay(to);
      return;
    }

    let frame: number;
    const start = performance.now();
    function tick(now: number) {
      const progress = Math.min((now - start) / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- durationMs is a prop that's never expected to change at runtime for a given card.
  }, [value]);

  return <>{format(display)}</>;
}
