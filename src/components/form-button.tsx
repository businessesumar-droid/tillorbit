"use client";

import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

/**
 * Drop-in replacement for a plain `<button type="submit">` that shows
 * real pending feedback (dimmed + "cursor-wait", optional text swap)
 * the instant its form starts submitting — keeps the exact same
 * className/look everywhere it's used, just adds the missing
 * "is this working?" signal.
 */
export function FormButton({
  className,
  children,
  pendingText,
  disabled,
  ...props
}: React.ComponentProps<"button"> & { pendingText?: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className={cn(className, pending && "cursor-wait opacity-60")}
      {...props}
    >
      {pending ? (pendingText ?? children) : children}
    </button>
  );
}
