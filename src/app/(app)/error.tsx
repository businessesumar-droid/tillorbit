"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    // No analytics/error-reporting service wired up yet — this is the
    // one place a stack trace is worth keeping during local dev.
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-sm space-y-4 p-8 text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="text-sm text-muted-foreground">
          This page hit an unexpected problem. Try again, or use the sidebar to go elsewhere.
        </p>
        <Button type="button" onClick={reset} className="w-full">
          Try again
        </Button>
      </Card>
    </main>
  );
}
