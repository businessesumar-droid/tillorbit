import { cn } from "@/lib/utils";

/**
 * The TillOrbit mark: a planet with a tilted orbit ring and a small
 * satellite — reads as "orbit" at a glance and works as a standalone
 * favicon/app icon as well as next to the wordmark.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={cn("shrink-0", className)}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="tillorbit-grad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A5B4FC" />
          <stop offset="1" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      <ellipse
        cx="16"
        cy="16"
        rx="14"
        ry="6.2"
        transform="rotate(-24 16 16)"
        stroke="url(#tillorbit-grad)"
        strokeWidth="2.1"
      />
      <circle cx="16" cy="16" r="6" fill="url(#tillorbit-grad)" />
      <circle cx="27.1" cy="9.4" r="2.1" fill="url(#tillorbit-grad)" />
    </svg>
  );
}

export function Logo({
  className,
  markClassName,
  wordmarkClassName,
  showWordmark = true,
}: {
  className?: string;
  markClassName?: string;
  wordmarkClassName?: string;
  showWordmark?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <LogoMark className={cn("size-7", markClassName)} />
      {showWordmark && (
        <span className={cn("text-lg font-semibold tracking-tight text-foreground", wordmarkClassName)}>
          TillOrbit
        </span>
      )}
    </div>
  );
}
