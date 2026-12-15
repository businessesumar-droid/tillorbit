"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { submitLead } from "./actions";

export function LeadForm() {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ success?: string; error?: string } | null>(null);

  async function action(formData: FormData) {
    setPending(true);
    setResult(null);
    const r = await submitLead(formData);
    setPending(false);
    setResult(r);
  }

  if (result?.success) {
    return (
      <div className="animate-in fade-in zoom-in-95 rounded-xl border border-primary/20 bg-primary/5 p-8 text-center">
        <p className="text-lg font-semibold">{result.success}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          A member of the Backend Billion Pakistan team will reach out shortly.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4 rounded-xl border border-border bg-card p-8 shadow-sm">
      {result?.error && (
        <p className="animate-in fade-in rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {result.error}
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Your business name</span>
          <input
            name="businessName"
            required
            placeholder="e.g. Bounzar"
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Your name</span>
          <input name="contactName" required className="w-full rounded-md border px-3 py-2 text-sm" />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Email</span>
          <input
            name="email"
            type="email"
            required
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Phone (optional)</span>
          <input name="phone" className="w-full rounded-md border px-3 py-2 text-sm" />
        </label>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="text-muted-foreground">Tell us about your shop (optional)</span>
        <textarea
          name="message"
          rows={3}
          placeholder="What do you sell, how many stores, anything else we should know?"
          className="w-full rounded-md border px-3 py-2 text-sm"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-3 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        {pending ? "Sending…" : "Get started"}
      </button>
    </form>
  );
}
