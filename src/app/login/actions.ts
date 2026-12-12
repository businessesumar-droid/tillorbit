"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolvePostLoginRedirect } from "@/lib/post-login-redirect";
import { setCurrentStoreCookie } from "@/lib/current-store";

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Please enter your email and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: "Wrong email or password." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_bbp_admin")
    .eq("user_id", user!.id)
    .maybeSingle();

  const { data: memberships } = await supabase
    .from("store_members")
    .select("store_id")
    .eq("user_id", user!.id)
    .eq("active", true);

  const destination = resolvePostLoginRedirect(
    (memberships ?? []).map((m) => m.store_id),
    profile?.is_bbp_admin ?? false,
  );

  if (destination.kind === "single-store") {
    await setCurrentStoreCookie(destination.storeId);
    redirect("/");
  }
  if (destination.kind === "store-switcher") {
    redirect("/select-store");
  }
  redirect("/no-access");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) {
    return { error: "Please enter your email." };
  }

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.APP_URL}/auth/callback?next=/reset-password`,
  });

  // Always say the same thing, whether or not the email exists —
  // do not reveal which emails have accounts.
  return {
    success: "If that email has an account, a reset link has been sent.",
  };
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: "Could not update password. Please try the link again." };
  }

  redirect("/login");
}
