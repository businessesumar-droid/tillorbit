"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { writeAuditLog } from "@/lib/audit-log";

type VariantInput = {
  color: string;
  size: string;
  cost_price: number;
  sale_price: number;
};

export async function createProduct(formData: FormData) {
  const storeId = await getCurrentStoreId();
  if (!storeId) {
    return { error: "No current store." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const defaultCost = Number(formData.get("defaultCost") ?? 0);
  const defaultPrice = Number(formData.get("defaultPrice") ?? 0);
  const newCategoryName = String(formData.get("newCategoryName") ?? "").trim();
  let categoryId = String(formData.get("categoryId") ?? "") || null;
  const variantsJson = String(formData.get("variants") ?? "[]");
  const unitOfMeasure = String(formData.get("unitOfMeasure") ?? "piece") as "piece" | "meter";

  if (name.length < 2 || name.length > 120) {
    return { error: "Product name must be 2–120 characters." };
  }
  if (defaultCost < 0 || defaultPrice < 0) {
    return { error: "Cost and price cannot be negative." };
  }

  let variants: VariantInput[];
  try {
    variants = JSON.parse(variantsJson);
  } catch {
    return { error: "Invalid variant data." };
  }
  if (!Array.isArray(variants) || variants.length === 0) {
    return { error: "Add at least one variant (tick a color/size combo)." };
  }

  const supabase = await createClient();

  if (newCategoryName) {
    const { data: newCategory, error: catErr } = await supabase
      .from("categories")
      .insert({ store_id: storeId, name: newCategoryName })
      .select()
      .single();
    if (catErr) {
      return { error: `Could not create category: ${catErr.message}` };
    }
    categoryId = newCategory.id;
  }

  const { data: product, error } = await supabase.rpc(
    "create_product_with_variants",
    {
      p_store_id: storeId,
      p_name: name,
      // Supabase's generated types don't reflect that Postgres function
      // params are nullable unless given a DEFAULT — these genuinely
      // accept SQL NULL at runtime.
      p_category_id: categoryId as string,
      p_description: description as string,
      p_default_cost: defaultCost,
      p_default_price: defaultPrice,
      p_variants: variants,
    },
  );

  if (error) {
    return { error: `Could not create product: ${error.message}` };
  }

  if (unitOfMeasure === "meter") {
    // create_product_with_variants doesn't know about unit_of_measure
    // (it's a newer field) — set it with a follow-up update rather than
    // touching that function's signature.
    await supabase.from("products").update({ unit_of_measure: "meter" }).eq("id", product.id);
  }

  revalidatePath("/products");
  redirect(`/products/${product.id}`);
}

export async function updateProduct(formData: FormData) {
  const storeId = await getCurrentStoreId();
  const productId = String(formData.get("productId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  if (!storeId) return { error: "No current store." };
  if (name.length < 2 || name.length > 120) {
    return { error: "Product name must be 2–120 characters." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ name, description })
    .eq("id", productId);

  if (error) return { error: "Could not update product." };
  revalidatePath(`/products/${productId}`);
  return { success: true };
}

export async function toggleProductPinned(productId: string, pinned: boolean) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ is_pinned: pinned })
    .eq("id", productId)
    .eq("store_id", storeId);

  if (error) return { error: "Could not save." };
  revalidatePath(`/products/${productId}`);
  revalidatePath("/pos");
  return { success: true };
}

export async function updateProductImage(productId: string, imageUrl: string) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ image_url: imageUrl })
    .eq("id", productId)
    .eq("store_id", storeId);

  if (error) return { error: "Could not save photo." };
  revalidatePath(`/products/${productId}`);
  revalidatePath("/products");
  revalidatePath("/pos");
  return { success: true };
}

export async function updateVariantPrice(formData: FormData) {
  const storeId = await getCurrentStoreId();
  const variantId = String(formData.get("variantId") ?? "");
  const productId = String(formData.get("productId") ?? "");
  const costPrice = Number(formData.get("costPrice") ?? 0);
  const salePrice = Number(formData.get("salePrice") ?? 0);
  if (!storeId) return { error: "No current store." };
  if (costPrice < 0 || salePrice < 0) {
    return { error: "Cost and price cannot be negative." };
  }

  const supabase = await createClient();
  const { data: before } = await supabase
    .from("variants")
    .select("cost_price, sale_price")
    .eq("id", variantId)
    .maybeSingle();

  const { error } = await supabase
    .from("variants")
    .update({ cost_price: costPrice, sale_price: salePrice })
    .eq("id", variantId);
  if (error) return { error: "Could not update price." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  await writeAuditLog(supabase, {
    storeId,
    userId: user?.id ?? null,
    action: "price_change",
    entity: "variants",
    entityId: variantId,
    before: before ? { cost_price: before.cost_price, sale_price: before.sale_price } : null,
    after: { cost_price: costPrice, sale_price: salePrice },
  });

  revalidatePath(`/products/${productId}`);
  return { success: true };
}

export async function archiveVariant(formData: FormData) {
  const storeId = await getCurrentStoreId();
  const variantId = String(formData.get("variantId") ?? "");
  const productId = String(formData.get("productId") ?? "");
  if (!storeId) return { error: "No current store." };

  const supabase = await createClient();

  const { data: variant } = await supabase
    .from("variants")
    .select("id, status")
    .eq("id", variantId)
    .maybeSingle();
  if (!variant) return { error: "Variant not found." };

  const { data: stockRows } = await supabase
    .from("stock_levels")
    .select("on_hand")
    .eq("variant_id", variantId);
  const totalOnHand = (stockRows ?? []).reduce((sum, r) => sum + r.on_hand, 0);
  if (totalOnHand !== 0) {
    return {
      error: "Cannot archive — this variant still has stock. Adjust to 0 first.",
    };
  }

  const { error } = await supabase
    .from("variants")
    .update({ status: "archived" })
    .eq("id", variantId);
  if (error) return { error: "Could not archive variant." };

  revalidatePath(`/products/${productId}`);
  return { success: true };
}

export async function addBarcode(formData: FormData) {
  const storeId = await getCurrentStoreId();
  const variantId = String(formData.get("variantId") ?? "");
  const productId = String(formData.get("productId") ?? "");
  const code = String(formData.get("code") ?? "").trim();
  if (!storeId) return { error: "No current store." };
  if (!code) return { error: "Enter a barcode." };

  const supabase = await createClient();
  const { error } = await supabase.from("variant_barcodes").insert({
    store_id: storeId,
    variant_id: variantId,
    code,
  });

  if (error) {
    if (error.message.includes("variant_barcodes_store_id_code_key")) {
      return { error: "That barcode is already used in this store." };
    }
    return { error: "Could not add barcode." };
  }

  revalidatePath(`/products/${productId}`);
  return { success: true };
}
