"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button, type buttonVariants } from "@/components/ui/button";
import type { VariantProps } from "class-variance-authority";

/**
 * A submit button that shows a spinner and disables itself the
 * instant its parent <form> starts submitting — no manual pending
 * state needed in the page/component. Works with both server actions
 * and normal form submissions, since useFormStatus reads the nearest
 * enclosing <form>'s real submission state.
 */
export function SubmitButton({
  children,
  pendingText,
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { pendingText?: React.ReactNode }) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      disabled={pending}
      variant={variant}
      size={size}
      className={className}
      {...props}
    >
      {pending && <Loader2 className="animate-spin" />}
      {pending ? (pendingText ?? children) : children}
    </Button>
  );
}
