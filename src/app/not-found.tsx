import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <AuthCard>
      <div className="space-y-4 text-center">
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="text-sm text-muted-foreground">
          This page does not exist, or you typed the address wrong.
        </p>
        <Link href="/" className={cn(buttonVariants(), "w-full")}>
          Go to Home
        </Link>
      </div>
    </AuthCard>
  );
}
