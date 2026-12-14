import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import {
  addBarcode,
  archiveVariant,
  toggleProductPinned,
  updateProduct,
  updateVariantPrice,
} from "../actions";
import { FormButton } from "@/components/form-button";
import { ProductImageUploader } from "./product-image-uploader";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: product } = await supabase
    .from("products")
    .select(
      "id, name, description, status, shopify_product_id, image_url, is_pinned, categories(name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!product) notFound();

  const { data: variants } = await supabase
    .from("variants")
    .select("id, color, size, sku, cost_price, sale_price, status, shopify_variant_id, variant_barcodes(code)")
    .eq("product_id", id)
    .order("sku");

  async function archiveAction(formData: FormData) {
    "use server";
    await archiveVariant(formData);
  }

  async function addBarcodeAction(formData: FormData) {
    "use server";
    await addBarcode(formData);
  }

  async function updateProductAction(formData: FormData) {
    "use server";
    await updateProduct(formData);
  }

  async function togglePinnedAction() {
    "use server";
    await toggleProductPinned(product!.id, !product!.is_pinned);
  }

  async function updateVariantPriceAction(formData: FormData) {
    "use server";
    await updateVariantPrice(formData);
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div>
        <Link href="/products" className="text-sm text-muted-foreground hover:underline">
          ← Products
        </Link>
        <h1 className="mt-1 text-xl font-semibold">{product.name}</h1>
        <p className="text-sm text-muted-foreground">
          {product.categories?.name ?? "No category"} · {product.status} — each row below is one
          color + size combination (a variant), with its own SKU, barcode, and stock.
        </p>
      </div>

      <div className="rounded-lg border bg-card p-4">
        <ProductImageUploader
          productId={product.id}
          storeId={storeId}
          currentUrl={product.image_url}
        />
      </div>

      <form action={updateProductAction} className="space-y-3 rounded-lg border bg-card p-4">
        <input type="hidden" name="productId" value={product.id} />
        <div>
          <label className="block text-sm font-medium">Product name</label>
          <input
            name="name"
            defaultValue={product.name}
            minLength={2}
            maxLength={120}
            className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium">Description</label>
          <textarea
            name="description"
            defaultValue={product.description ?? ""}
            rows={2}
            className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>
        <FormButton
          className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
          >
          Save changes
        </FormButton>
      </form>

      <div className="flex gap-3">
        <Link
          href={`/stock-in?variantIds=${(variants ?? []).map((v) => v.id).join(",")}`}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
        >
          Stock in now
        </Link>
        <Link
          href={`/labels?variantIds=${(variants ?? []).map((v) => v.id).join(",")}`}
          className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Print labels
        </Link>
        <form action={togglePinnedAction}>
          <FormButton className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent">
            {product.is_pinned ? "Unpin from quick-add grid" : "Pin to quick-add grid"}
          </FormButton>
        </form>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2">SKU</th>
              <th className="px-4 py-2">Barcodes</th>
              <th className="px-4 py-2">Color</th>
              <th className="px-4 py-2">Size</th>
              <th className="px-4 py-2">Cost</th>
              <th className="px-4 py-2">Price</th>
              <th className="px-4 py-2">Shopify</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {(variants ?? []).map((v) => (
              <tr key={v.id} className="border-t align-top">
                <td className="px-4 py-2 font-mono">{v.sku}</td>
                <td className="px-4 py-2">
                  <div className="space-y-1">
                    {v.variant_barcodes.map((b) => (
                      <div key={b.code} className="font-mono text-xs">
                        {b.code}
                      </div>
                    ))}
                    <form action={addBarcodeAction} className="flex items-center gap-1">
                      <input type="hidden" name="variantId" value={v.id} />
                      <input type="hidden" name="productId" value={product.id} />
                      <input
                        name="code"
                        placeholder="Add code"
                        className="w-24 rounded-md border px-1 py-0.5 text-xs"
                      />
                      <FormButton className="text-xs text-muted-foreground hover:underline">
                        Add
                      </FormButton>
                    </form>
                  </div>
                </td>
                <td className="px-4 py-2">{v.color || "—"}</td>
                <td className="px-4 py-2">{v.size || "—"}</td>
                <td className="px-4 py-2" colSpan={2}>
                  <form
                    action={updateVariantPriceAction}
                    className="flex items-center gap-2"
                  >
                    <input type="hidden" name="variantId" value={v.id} />
                    <input type="hidden" name="productId" value={product.id} />
                    <span className="text-xs text-muted-foreground">Cost</span>
                    <input
                      name="costPrice"
                      type="number"
                      min={0}
                      defaultValue={v.cost_price}
                      className="w-20 rounded-md border px-1 py-0.5"
                    />
                    <span className="text-xs text-muted-foreground">Price</span>
                    <input
                      name="salePrice"
                      type="number"
                      min={0}
                      defaultValue={v.sale_price}
                      className="w-20 rounded-md border px-1 py-0.5"
                    />
                    <FormButton className="text-xs text-muted-foreground hover:underline">
                      Save
                    </FormButton>
                  </form>
                  {v.cost_price > v.sale_price && (
                    <p className="mt-1 text-xs text-amber-700">
                      Warning: price is below cost.
                    </p>
                  )}
                </td>
                <td className="px-4 py-2">{v.shopify_variant_id ? "Linked" : "No"}</td>
                <td className="px-4 py-2">{v.status}</td>
                <td className="px-4 py-2">
                  {v.status === "active" && (
                    <form action={archiveAction}>
                      <input type="hidden" name="variantId" value={v.id} />
                      <input type="hidden" name="productId" value={product.id} />
                      <FormButton className="text-xs text-destructive hover:underline">
                        Archive
                      </FormButton>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {(variants ?? []).length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-muted-foreground">
                  No variants.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
