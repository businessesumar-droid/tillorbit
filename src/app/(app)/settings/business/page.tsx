import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { FormButton } from "@/components/form-button";
import { updateBusinessProfile } from "./actions";

export default async function BusinessSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");
  const params = await searchParams;

  const supabase = await createClient();
  const { data: isOwner } = await supabase.rpc("has_role", {
    p_store_id: storeId,
    p_roles: ["owner"],
  });
  if (!isOwner) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10 text-center text-sm text-muted-foreground">
        Only the store owner can change business details.
      </main>
    );
  }

  const { data: store } = await supabase
    .from("stores")
    .select("name, address, phone, ntn, receipt_footer, location_url")
    .eq("id", storeId)
    .maybeSingle();

  async function save(formData: FormData) {
    "use server";
    const result = await updateBusinessProfile(formData);
    const { redirect } = await import("next/navigation");
    redirect(
      `/settings/business?message=${encodeURIComponent(result?.success ?? result?.error ?? "")}`,
    );
  }

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Business details</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your store&apos;s name, address, and contact details. These show on printed receipts.
        </p>
      </div>

      {params.message && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
          {params.message}
        </p>
      )}

      <form action={save} className="space-y-4 rounded-lg border bg-card p-6">
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Store name</span>
          <input
            name="name"
            defaultValue={store?.name}
            required
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Address</span>
          <input
            name="address"
            defaultValue={store?.address ?? ""}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Physical location (Google Maps link)</span>
          <input
            name="locationUrl"
            type="url"
            placeholder="https://maps.google.com/..."
            defaultValue={store?.location_url ?? ""}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
          <span className="block text-xs text-muted-foreground">
            Open your shop in Google Maps, tap Share, and paste the link here.
          </span>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Phone</span>
          <input
            name="phone"
            defaultValue={store?.phone ?? ""}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">NTN</span>
          <input
            name="ntn"
            defaultValue={store?.ntn ?? ""}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Receipt footer (printed on every receipt)</span>
          <textarea
            name="receiptFooter"
            rows={2}
            defaultValue={store?.receipt_footer ?? ""}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </label>
        <FormButton className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">
          Save
        </FormButton>
      </form>
    </main>
  );
}
