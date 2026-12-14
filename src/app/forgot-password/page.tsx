import { AuthCard } from "@/components/auth-card";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset } from "../login/actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const params = await searchParams;

  async function action(formData: FormData) {
    "use server";
    const result = await requestPasswordReset(formData);
    const { redirect } = await import("next/navigation");
    const message = result?.success ?? result?.error ?? "";
    redirect(`/forgot-password?message=${encodeURIComponent(message)}`);
  }

  return (
    <AuthCard>
      <div>
        <h1 className="text-xl font-semibold">Forgot password</h1>
        <p className="text-sm text-muted-foreground">
          Enter your email. We will send you a link to set a new password.
        </p>
      </div>

      {params.message && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
          {params.message}
        </p>
      )}

      <form action={action} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <SubmitButton className="w-full">
          Send reset link
        </SubmitButton>
      </form>
    </AuthCard>
  );
}
