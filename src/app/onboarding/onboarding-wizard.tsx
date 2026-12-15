"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Rocket, Users } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { RoleSelect } from "@/components/role-select";
import { completeOnboarding } from "./actions";
import { updateBusinessProfile } from "../(app)/settings/business/actions";
import { inviteMember } from "../(app)/settings/users/actions";

const ROLES = ["manager", "cashier", "warehouse", "order_agent"] as const;

type Step = "welcome" | "business" | "staff";

export function OnboardingWizard({
  storeId,
  storeName,
  initialAddress,
  initialPhone,
}: {
  storeId: string;
  storeName: string;
  initialAddress: string;
  initialPhone: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("welcome");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invitedEmails, setInvitedEmails] = useState<string[]>([]);

  async function finish() {
    setPending(true);
    await completeOnboarding();
    router.push("/");
    router.refresh();
  }

  async function submitBusiness(formData: FormData) {
    setPending(true);
    setError(null);
    const result = await updateBusinessProfile(formData);
    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    setStep("staff");
  }

  async function submitInvite(formData: FormData) {
    setPending(true);
    setError(null);
    formData.set("storeId", storeId);
    const result = await inviteMember(formData);
    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    setInvitedEmails((prev) => [...prev, String(formData.get("email"))]);
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,oklch(0.4_0.16_274/0.5),transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-indigo-500/20 blur-3xl"
      />

      <div
        key={step}
        className="relative w-full max-w-lg animate-in fade-in zoom-in-95 slide-in-from-bottom-2 duration-500 space-y-6"
      >
        {step === "welcome" && (
          <div className="space-y-6 rounded-2xl border border-white/10 bg-white p-10 text-center shadow-2xl shadow-black/40">
            <div className="flex justify-center">
              <LogoMark className="size-16 animate-in zoom-in spin-in-6 duration-700" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Welcome to TillOrbit</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{storeName}</span> is ready. Before
                you start selling, let&apos;s set a few things up — it only takes a minute, and you
                can skip anything and come back to it later.
              </p>
            </div>
            <p className="rounded-lg bg-accent px-4 py-3 text-xs text-accent-foreground">
              TillOrbit was built by <span className="font-medium">Umar Mahmood</span> and the
              Backend Billion Pakistan team. Thank you for using it — we hope it makes running
              your shop a little easier every single day.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setStep("business")}
                className="flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary/90"
              >
                <Rocket className="size-4" />
                Let&apos;s get started
              </button>
              <button
                type="button"
                onClick={finish}
                disabled={pending}
                className="text-sm text-muted-foreground hover:underline disabled:opacity-50"
              >
                Skip setup for now
              </button>
            </div>
          </div>
        )}

        {step === "business" && (
          <div className="space-y-5 rounded-2xl border border-white/10 bg-white p-8 shadow-2xl shadow-black/40">
            <div>
              <h2 className="text-lg font-semibold">Your business details</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                These show on every printed receipt. You can change them later in Settings.
              </p>
            </div>
            {error && (
              <p className="animate-in fade-in rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            <form action={submitBusiness} className="space-y-3">
              <label className="block space-y-1 text-sm">
                <span className="text-muted-foreground">Store name</span>
                <input
                  name="name"
                  defaultValue={storeName}
                  required
                  className="w-full rounded-md border px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="text-muted-foreground">Address</span>
                <input
                  name="address"
                  defaultValue={initialAddress}
                  className="w-full rounded-md border px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="text-muted-foreground">Phone</span>
                <input
                  name="phone"
                  defaultValue={initialPhone}
                  className="w-full rounded-md border px-3 py-2 text-sm"
                />
              </label>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={finish}
                  disabled={pending}
                  className="text-sm text-muted-foreground hover:underline disabled:opacity-50"
                >
                  Skip setup for now
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
                >
                  {pending && <Loader2 className="size-3.5 animate-spin" />}
                  Continue
                </button>
              </div>
            </form>
          </div>
        )}

        {step === "staff" && (
          <div className="space-y-5 rounded-2xl border border-white/10 bg-white p-8 shadow-2xl shadow-black/40">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Users className="size-5" />
                Add your staff
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Invite the people who&apos;ll use TillOrbit and pick what each one can do. You can
                add more, or change this, any time in Settings — Users.
              </p>
            </div>
            {error && (
              <p className="animate-in fade-in rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            {invitedEmails.length > 0 && (
              <ul className="space-y-1 text-sm">
                {invitedEmails.map((email) => (
                  <li key={email} className="animate-in fade-in slide-in-from-left-1 text-green-700">
                    ✓ Invited {email}
                  </li>
                ))}
              </ul>
            )}
            <form action={submitInvite} className="space-y-3">
              <label className="block space-y-1 text-sm">
                <span className="text-muted-foreground">Email</span>
                <input
                  name="email"
                  type="email"
                  placeholder="staff@example.com"
                  required
                  className="w-full rounded-md border px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="text-muted-foreground">Role</span>
                <RoleSelect roles={ROLES} />
              </label>
              <button
                type="submit"
                disabled={pending}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
              >
                {pending && <Loader2 className="size-3.5 animate-spin" />}
                Invite this person
              </button>
            </form>
            <div className="flex items-center justify-between border-t pt-4">
              <button
                type="button"
                onClick={finish}
                disabled={pending}
                className="text-sm text-muted-foreground hover:underline disabled:opacity-50"
              >
                Skip for now
              </button>
              <button
                type="button"
                onClick={finish}
                disabled={pending}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
              >
                {pending ? "Finishing…" : "Done — take me to TillOrbit"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
