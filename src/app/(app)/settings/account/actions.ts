"use server";

import { createClient } from "@/lib/supabase/server";

export async function updateProfileDetails(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." };

  const fullName = String(formData.get("fullName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  if (fullName.length < 2 || fullName.length > 120) {
    return { error: "Name must be 2–120 characters." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName, phone })
    .eq("user_id", user.id);
  if (error) return { error: "Could not save your details." };

  return { success: "Saved." };
}

export async function updateAvatar(avatarUrl: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." };

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("user_id", user.id);
  if (error) return { error: "Could not save your photo." };

  return { success: true };
}

export async function changePassword(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { error: "Not signed in." };

  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  if (newPassword.length < 8) {
    return { error: "New password must be at least 8 characters." };
  }

  // Re-check the current password before allowing a change, so a
  // session left open on a shared till can't be used to silently
  // lock someone else out of their own account.
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (signInError) return { error: "Current password is wrong." };

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { error: "Could not change password." };

  return { success: "Password changed." };
}

export async function changeEmail(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." };

  const newEmail = String(formData.get("newEmail") ?? "").trim();
  if (!newEmail || !newEmail.includes("@")) {
    return { error: "Please enter a valid email." };
  }

  const { error } = await supabase.auth.updateUser(
    { email: newEmail },
    { emailRedirectTo: `${process.env.APP_URL}/auth/callback?next=/settings/account` },
  );
  if (error) return { error: `Could not change email: ${error.message}` };

  return {
    success: "Check your new email address for a confirmation link to finish the change.",
  };
}
