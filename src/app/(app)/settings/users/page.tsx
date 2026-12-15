import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import {
  inviteMember,
  setMemberActive,
  setMemberPin,
  updateMemberRole,
} from "./actions";
import { FormButton } from "@/components/form-button";

const ROLES = ["owner", "manager", "cashier", "warehouse", "order_agent"] as const;

export default async function SettingsUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const params = await searchParams;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: isOwner } = await supabase.rpc("has_role", {
    p_store_id: storeId,
    p_roles: ["owner"],
  });

  if (!isOwner) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10 text-center text-sm text-muted-foreground">
        Only the store owner can manage users.
      </main>
    );
  }

  const { data: memberRows } = await supabase
    .from("store_members")
    .select("id, user_id, role, active, pin_hash")
    .eq("store_id", storeId)
    .order("created_at");

  const userIds = (memberRows ?? []).map((m) => m.user_id);
  const { data: profileRows } = await supabase
    .from("profiles")
    .select("user_id, full_name")
    .in("user_id", userIds.length > 0 ? userIds : [""]);

  const nameByUserId = new Map(
    (profileRows ?? []).map((p) => [p.user_id, p.full_name]),
  );
  const members = (memberRows ?? []).map((m) => ({
    ...m,
    full_name: nameByUserId.get(m.user_id) ?? null,
  }));

  async function invite(formData: FormData) {
    "use server";
    formData.set("storeId", storeId!);
    const result = await inviteMember(formData);
    const { redirect } = await import("next/navigation");
    redirect(
      `/settings/users?message=${encodeURIComponent(result?.success ?? result?.error ?? "")}`,
    );
  }

  async function changeRole(formData: FormData) {
    "use server";
    formData.set("storeId", storeId!);
    await updateMemberRole(formData);
    const { redirect } = await import("next/navigation");
    redirect("/settings/users");
  }

  async function toggleActive(formData: FormData) {
    "use server";
    formData.set("storeId", storeId!);
    await setMemberActive(formData);
    const { redirect } = await import("next/navigation");
    redirect("/settings/users");
  }

  async function changePin(formData: FormData) {
    "use server";
    formData.set("storeId", storeId!);
    const result = await setMemberPin(formData);
    const { redirect } = await import("next/navigation");
    redirect(
      `/settings/users?message=${encodeURIComponent(result?.success ?? result?.error ?? "")}`,
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Settings — Users</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Add your staff here and give each one a role (owner, manager, cashier, warehouse, or
          order agent). Give each person their own PIN — an owner or manager&apos;s PIN approves
          things like big discounts, and anyone&apos;s PIN identifies them when they lock and
          unlock a shared till.
        </p>
      </div>

      {params.message && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
          {params.message}
        </p>
      )}

      <section className="space-y-3 rounded-lg border bg-card p-6">
        <h2 className="font-medium">Invite a new user</h2>
        <form action={invite} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            name="email"
            type="email"
            placeholder="Email"
            required
            className="rounded-md border px-3 py-2 text-sm"
          />
          <select name="role" required className="rounded-md border px-3 py-2 text-sm">
            {ROLES.filter((r) => r !== "owner").map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
          <FormButton
            className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary/90"
            >
            Invite
          </FormButton>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Members</h2>
        <div className="overflow-hidden rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2">Active</th>
                <th className="px-4 py-2">PIN</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className="border-t align-top">
                  <td className="px-4 py-2">{m.full_name ?? "(pending)"}</td>
                  <td className="px-4 py-2">
                    <form action={changeRole} className="flex items-center gap-2">
                      <input type="hidden" name="memberId" value={m.id} />
                      <select
                        name="role"
                        defaultValue={m.role}
                        className="rounded-md border px-2 py-1 text-sm"
                      >
                        {ROLES.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                      <FormButton className="text-foreground hover:underline">
                        Save
                      </FormButton>
                    </form>
                  </td>
                  <td className="px-4 py-2">
                    <form action={toggleActive}>
                      <input type="hidden" name="memberId" value={m.id} />
                      <input type="hidden" name="active" value={(!m.active).toString()} />
                      <FormButton className={m.active ? "text-green-700" : "text-destructive"}>
                        {m.active ? "Active" : "Inactive"}
                      </FormButton>
                    </form>
                  </td>
                  <td className="px-4 py-2">
                    <form action={changePin} className="flex items-center gap-2">
                      <input type="hidden" name="memberId" value={m.id} />
                      <input
                        name="pin"
                        type="password"
                        inputMode="numeric"
                        placeholder={m.pin_hash ? "Change PIN" : "Set PIN"}
                        maxLength={6}
                        className="w-28 rounded-md border px-2 py-1 text-sm"
                      />
                      <FormButton className="text-foreground hover:underline">
                        Save
                      </FormButton>
                    </form>
                  </td>
                </tr>
              ))}
              {members.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                    No members yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
