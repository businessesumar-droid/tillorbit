"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStoreId } from "@/lib/current-store";
import { requireStoreOwner } from "@/lib/require-store-owner";
import {
  getShopifyAccessToken,
  listShopifyProducts,
  updateShopifyVariantSku,
} from "@/lib/shopify";

export type ImportSummary = {
  linked: number;
  created: number;
  skippedNoSku: number;
  skuWriteBackWarnings: string[];
};

export async function importFromShopify(startAtZero: boolean): Promise<
  { error: string } | { success: true; summary: ImportSummary }
> {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };
  await requireStoreOwner(storeId);

  const admin = createAdminClient();
  const { data: connection } = await admin
    .from("shopify_connections")
    .select("shop_domain, client_id, shopify_location_id")
    .eq("store_id", storeId)
    .maybeSingle();
  if (!connection) return { error: "Not connected to Shopify yet." };
  if (!connection.shopify_location_id) {
    return { error: "Choose a Shopify location first." };
  }

  const { data: clientSecret } = await admin.rpc("get_shopify_client_secret", {
    p_store_id: storeId,
  });
  if (!clientSecret) return { error: "Could not read the saved secret." };

  let accessToken: string;
  try {
    const token = await getShopifyAccessToken(
      connection.shop_domain,
      connection.client_id,
      clientSecret,
    );
    accessToken = token.accessToken;
  } catch {
    return { error: "Could not get an access token — check the connection." };
  }

  let shopifyProducts: Awaited<ReturnType<typeof listShopifyProducts>>;
  try {
    shopifyProducts = await listShopifyProducts(
      connection.shop_domain,
      accessToken,
      connection.shopify_location_id,
    );
  } catch (err) {
    return {
      error: `Could not read products from Shopify: ${err instanceof Error ? err.message : "unknown error"}`,
    };
  }

  const supabase = await createClient();
  const { data: location } = await supabase
    .from("locations")
    .select("id")
    .eq("store_id", storeId)
    .eq("is_default", true)
    .maybeSingle();
  if (!location) return { error: "No default location found." };

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const summary: ImportSummary = {
    linked: 0,
    created: 0,
    skippedNoSku: 0,
    skuWriteBackWarnings: [],
  };

  for (const shopifyProduct of shopifyProducts) {
    let ourProductId: string | null = null;

    for (const shopifyVariant of shopifyProduct.variants) {
      let matchedVariantId: string | null = null;

      if (shopifyVariant.sku) {
        const { data: bySku } = await admin
          .from("variants")
          .select("id, product_id")
          .eq("store_id", storeId)
          .eq("sku", shopifyVariant.sku)
          .maybeSingle();

        if (bySku) {
          matchedVariantId = bySku.id;
          ourProductId = bySku.product_id;
        } else {
          const { data: byBarcode } = await admin
            .from("variant_barcodes")
            .select("variant_id, variants!inner(product_id)")
            .eq("store_id", storeId)
            .eq("code", shopifyVariant.sku)
            .maybeSingle();
          if (byBarcode) {
            matchedVariantId = byBarcode.variant_id;
            ourProductId = byBarcode.variants.product_id;
          }
        }
      }

      if (matchedVariantId) {
        await admin
          .from("variants")
          .update({
            shopify_variant_id: shopifyVariant.variantId,
            shopify_inventory_item_id: shopifyVariant.inventoryItemId,
          })
          .eq("id", matchedVariantId);
        await admin
          .from("products")
          .update({ shopify_product_id: shopifyProduct.productId })
          .eq("id", ourProductId!);
        summary.linked += 1;
        continue;
      }

      if (!ourProductId) {
        const { data: newProduct } = await admin
          .from("products")
          .insert({
            store_id: storeId,
            name: shopifyProduct.productTitle,
            shopify_product_id: shopifyProduct.productId,
          })
          .select()
          .single();
        ourProductId = newProduct!.id;
      }

      const { data: newSku } = await admin.rpc("generate_sku", {
        p_store_id: storeId,
      });

      const { data: newVariant } = await admin
        .from("variants")
        .insert({
          store_id: storeId,
          product_id: ourProductId,
          color: shopifyVariant.color,
          size: shopifyVariant.size,
          sku: newSku!,
          cost_price: 0,
          sale_price: 0,
          shopify_variant_id: shopifyVariant.variantId,
          shopify_inventory_item_id: shopifyVariant.inventoryItemId,
        })
        .select()
        .single();

      const skuWriteBack = await updateShopifyVariantSku(
        connection.shop_domain,
        accessToken,
        shopifyVariant.inventoryItemId,
        newSku!,
      );
      if (!skuWriteBack.success) {
        summary.skuWriteBackWarnings.push(`${newSku} (${shopifyVariant.title})`);
      }

      if (!startAtZero && shopifyVariant.availableQuantity > 0) {
        await admin.rpc("apply_stock_movement", {
          p_store_id: storeId,
          p_variant_id: newVariant!.id,
          p_location_id: location.id,
          p_qty_change: shopifyVariant.availableQuantity,
          p_reason: "initial_import",
          p_ref_type: "import",
          p_ref_id: null as unknown as string,
          p_note: "Shopify import",
          p_created_by: user!.id,
          p_approved_by: null as unknown as string,
        });
      }

      summary.created += 1;
    }
  }

  await admin
    .from("shopify_connections")
    .update({ last_full_sync_at: new Date().toISOString() })
    .eq("store_id", storeId);

  revalidatePath("/settings/shopify");
  revalidatePath("/products");
  return { success: true, summary };
}
