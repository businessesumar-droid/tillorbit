import { AuthCard } from "@/components/auth-card";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updatePassword } from "../login/actions";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  async function action(formData: FormData) {
    "use server";
    const result = await updatePassword(formData);
    if (result?.error) {
      const { redirect } = await import("next/navigation");
      redirect(`/reset-password?error=${encodeURIComponent(result.error)}`);
    }
  }

  return (
    <AuthCard>
      <div>
        <h1 className="text-xl font-semibold">Set a new password</h1>
      </div>

      {params.error && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {params.error}
        </p>
      )}

      <form action={action} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
          />
        </div>
        <SubmitButton className="w-full">
          Save password
        </SubmitButton>
      </form>
    </AuthCard>
  );
}
