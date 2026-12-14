import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AvatarUploader } from "./avatar-uploader";
import { FormButton } from "@/components/form-button";
import { updateProfileDetails, changePassword, changeEmail } from "./actions";

export default async function AccountSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, avatar_url")
    .eq("user_id", user.id)
    .maybeSingle();

  async function saveDetails(formData: FormData) {
    "use server";
    const result = await updateProfileDetails(formData);
    const { redirect } = await import("next/navigation");
    redirect(
      `/settings/account?message=${encodeURIComponent(result?.success ?? result?.error ?? "")}`,
    );
  }

  async function savePassword(formData: FormData) {
    "use server";
    const result = await changePassword(formData);
    const { redirect } = await import("next/navigation");
    redirect(
      `/settings/account?message=${encodeURIComponent(result?.success ?? result?.error ?? "")}`,
    );
  }

  async function saveEmail(formData: FormData) {
    "use server";
    const result = await changeEmail(formData);
    const { redirect } = await import("next/navigation");
    redirect(
      `/settings/account?message=${encodeURIComponent(result?.success ?? result?.error ?? "")}`,
    );
  }

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">My account</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your name, photo, email, and password — just for you, separate from your store&apos;s
          business details.
        </p>
      </div>

      {params.message && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
          {params.message}
        </p>
      )}

      <section className="space-y-4 rounded-lg border bg-card p-6">
        <h2 className="font-medium">Profile photo</h2>
        <AvatarUploader currentUrl={profile?.avatar_url ?? null} />
      </section>

      <form action={saveDetails} className="space-y-4 rounded-lg border bg-card p-6">
        <h2 className="font-medium">Name and phone</h2>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Full name</span>
          <input
            name="fullName"
            defaultValue={profile?.full_name ?? ""}
            required
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Phone</span>
          <input
            name="phone"
            defaultValue={profile?.phone ?? ""}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <FormButton className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">
          Save
        </FormButton>
      </form>

      <form action={saveEmail} className="space-y-4 rounded-lg border bg-card p-6">
        <h2 className="font-medium">Email</h2>
        <p className="text-xs text-muted-foreground">Current: {user.email}</p>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">New email</span>
          <input
            name="newEmail"
            type="email"
            required
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <FormButton className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent">
          Change email
        </FormButton>
        <p className="text-xs text-muted-foreground">
          You&apos;ll get a confirmation link at the new address before the change takes effect.
        </p>
      </form>

      <form action={savePassword} className="space-y-4 rounded-lg border bg-card p-6">
        <h2 className="font-medium">Password</h2>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Current password</span>
          <input
            name="currentPassword"
            type="password"
            required
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">New password (at least 8 characters)</span>
          <input
            name="newPassword"
            type="password"
            minLength={8}
            required
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <FormButton className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent">
          Change password
        </FormButton>
      </form>
    </main>
  );
}
