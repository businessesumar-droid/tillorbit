import Link from "next/link";
import { redirect } from "next/navigation";
import { Package } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { EmptyState } from "@/components/empty-state";
import { FormButton } from "@/components/form-button";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    notLinked?: string;
    archived?: string;
  }>;
}) {
  const params = await searchParams;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();

  let query = supabase
    .from("products")
    .select(
      "id, name, status, shopify_product_id, category_id, image_url, categories(name), variants(id, sale_price, status)",
    )
    .eq("store_id", storeId)
    .order("name");

  if (params.category) query = query.eq("category_id", params.category);
  if (params.notLinked === "1") query = query.is("shopify_product_id", null);
  query = query.eq("status", params.archived === "1" ? "archived" : "active");

  const { data: products } = await query;
  const { data: categories } = await supabase
    .from("categories")
    .select("id, name")
    .eq("store_id", storeId)
    .order("name");

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Products</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every shoe you sell, with its colors, sizes, and price. Add a new product here before you
            can sell it or put it in stock.
          </p>
        </div>
        <Link
          href="/products/new"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
        >
          + New product
        </Link>
      </div>

      <form className="flex flex-wrap items-center gap-3 text-sm">
        <select name="category" defaultValue={params.category ?? ""} className="rounded-md border px-3 py-2">
          <option value="">All categories</option>
          {(categories ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            name="notLinked"
            value="1"
            defaultChecked={params.notLinked === "1"}
          />
          Not linked to Shopify
        </label>
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            name="archived"
            value="1"
            defaultChecked={params.archived === "1"}
          />
          Archived
        </label>
        <FormButton className="rounded-md border px-3 py-2 hover:bg-accent">
          Filter
        </FormButton>
      </form>

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Category</th>
              <th className="px-4 py-2">Variants</th>
              <th className="px-4 py-2">Price range</th>
              <th className="px-4 py-2">Shopify</th>
              <th className="px-4 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {(products ?? []).map((p) => {
              const activeVariants = p.variants.filter((v) => v.status === "active");
              const prices = activeVariants.map((v) => v.sale_price);
              const priceRange =
                prices.length === 0
                  ? "—"
                  : Math.min(...prices) === Math.max(...prices)
                    ? formatPKR(prices[0])
                    : `${formatPKR(Math.min(...prices))}–${formatPKR(Math.max(...prices))}`;

              return (
                <tr key={p.id} className="border-t">
                  <td className="px-4 py-2">
                    <Link href={`/products/${p.id}`} className="flex items-center gap-2.5 font-medium hover:underline">
                      <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-xs font-semibold text-muted-foreground">
                        {p.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element -- product photo URL comes from Supabase Storage / Shopify, not a known-size static asset.
                          <img src={p.image_url} alt="" className="size-full object-cover" />
                        ) : (
                          p.name.charAt(0).toUpperCase()
                        )}
                      </span>
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{p.categories?.name ?? "—"}</td>
                  <td className="px-4 py-2">{activeVariants.length}</td>
                  <td className="px-4 py-2">{priceRange}</td>
                  <td className="px-4 py-2">{p.shopify_product_id ? "Yes" : "No"}</td>
                  <td className="px-4 py-2">{p.status}</td>
                </tr>
              );
            })}
            {(products ?? []).length === 0 && (
              <tr>
                <td colSpan={6}>
                  <EmptyState icon={Package} label="No products yet." />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
