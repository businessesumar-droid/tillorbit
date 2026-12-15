"use server";

import { createAdminClient } from "@/lib/supabase/admin";

export async function submitLead(formData: FormData) {
  const businessName = String(formData.get("businessName") ?? "").trim();
  const contactName = String(formData.get("contactName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const message = String(formData.get("message") ?? "").trim() || null;

  if (!businessName || !contactName) {
    return { error: "Please tell us your business name and your name." };
  }
  if (!email || !email.includes("@")) {
    return { error: "Please enter a valid email." };
  }

  const admin = createAdminClient();
  const { error } = await admin.from("leads").insert({
    business_name: businessName,
    contact_name: contactName,
    email,
    phone,
    message,
  });

  if (error) return { error: "Could not send your message. Please try again." };
  return { success: "Thanks! We'll be in touch soon." };
}
