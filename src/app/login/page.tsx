import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  async function action(formData: FormData) {
    "use server";
    const result = await signIn(formData);
    if (result?.error) {
      const { redirect } = await import("next/navigation");
      redirect(`/login?error=${encodeURIComponent(result.error)}`);
    }
  }

  return (
    <AuthCard>
      <div>
        <h1 className="text-xl font-semibold">Log in</h1>
        <p className="text-sm text-muted-foreground">Enter your email and password.</p>
      </div>

      {params.error && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {params.error}
        </p>
      )}

      <form action={action} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
          />
        </div>
        <SubmitButton className="w-full">
          Log in
        </SubmitButton>
      </form>

      <Link
        href="/forgot-password"
        className="block text-center text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        Forgot password?
      </Link>
    </AuthCard>
  );
}
