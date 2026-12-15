"use client";

import { Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { createProduct } from "../actions";

type Category = { id: string; name: string };

function ChipInput({
  label,
  values,
  onChange,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function add() {
    const v = draft.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setDraft("");
  }

  return (
    <div>
      <label className="block text-sm font-medium">{label}</label>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        {values.map((v) => (
          <span
            key={v}
            className="flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-sm"
          >
            {v}
            <button
              type="button"
              onClick={() => onChange(values.filter((x) => x !== v))}
              className="text-muted-foreground hover:text-foreground"
            >
              ×
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={`Add ${label.toLowerCase()}, press Enter`}
          className="rounded-md border px-2 py-1 text-sm"
        />
      </div>
    </div>
  );
}

export function VariantBuilder({ categories }: { categories: Category[] }) {
  const [unitOfMeasure, setUnitOfMeasure] = useState<"piece" | "meter">("piece");
  const [colors, setColors] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [defaultCost, setDefaultCost] = useState(0);
  const [defaultPrice, setDefaultPrice] = useState(0);
  const [included, setIncluded] = useState<Record<string, boolean>>({});
  const [overrides, setOverrides] = useState<
    Record<string, { cost: number; price: number }>
  >({});
  const [useNewCategory, setUseNewCategory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const combos = useMemo(() => {
    if (colors.length === 0 && sizes.length === 0) return [];
    const colorList = colors.length > 0 ? colors : [""];
    const sizeList = sizes.length > 0 ? sizes : [""];
    return colorList.flatMap((color) => sizeList.map((size) => ({ color, size })));
  }, [colors, sizes]);

  function key(color: string, size: string) {
    return `${color}__${size}`;
  }

  async function action(formData: FormData) {
    setError(null);
    const variants = combos
      .filter((c) => included[key(c.color, c.size)] ?? true)
      .map((c) => {
        const o = overrides[key(c.color, c.size)];
        return {
          color: c.color,
          size: c.size,
          cost_price: o?.cost ?? defaultCost,
          sale_price: o?.price ?? defaultPrice,
        };
      });

    if (variants.length === 0) {
      setError("Tick at least one color/size combination.");
      return;
    }

    formData.set("variants", JSON.stringify(variants));
    setPending(true);
    const result = await createProduct(formData);
    setPending(false);
    if (result?.error) setError(result.error);
  }

  return (
    <form action={action} className="space-y-6">
      {error && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}

      <div className="rounded-lg border p-4">
        <label className="block text-sm font-medium">Sells by</label>
        <div className="mt-2 flex gap-4 text-sm">
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              name="unitOfMeasure"
              value="piece"
              checked={unitOfMeasure === "piece"}
              onChange={() => setUnitOfMeasure("piece")}
            />
            Each (shoes, bags, anything counted one by one)
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              name="unitOfMeasure"
              value="meter"
              checked={unitOfMeasure === "meter"}
              onChange={() => setUnitOfMeasure("meter")}
            />
            Meter (cloth/fabric — one barcode per bolt, customer buys any length)
          </label>
        </div>
        {unitOfMeasure === "meter" && (
          <p className="mt-2 text-xs text-muted-foreground">
            Each variant below is one bolt (e.g. one &quot;thaan&quot;). Cost and price are per
            meter. At the till, the cashier scans the bolt&apos;s barcode and types how many
            meters the customer is buying.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium">Product name</label>
          <input
            name="name"
            required
            minLength={2}
            maxLength={120}
            className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">Category</label>
          {!useNewCategory ? (
            <div className="mt-1 flex items-center gap-2">
              <select name="categoryId" className="w-full rounded-md border px-3 py-2 text-sm">
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setUseNewCategory(true)}
                className="text-sm whitespace-nowrap text-muted-foreground hover:underline"
              >
                + New
              </button>
            </div>
          ) : (
            <div className="mt-1 flex items-center gap-2">
              <input
                name="newCategoryName"
                placeholder="New category name"
                className="w-full rounded-md border px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => setUseNewCategory(false)}
                className="text-sm whitespace-nowrap text-muted-foreground hover:underline"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-medium">Description</label>
          <textarea
            name="description"
            rows={2}
            className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">
            Default cost (Rs{unitOfMeasure === "meter" ? " per meter" : ""})
          </label>
          <input
            name="defaultCost"
            type="number"
            min={0}
            value={defaultCost}
            onChange={(e) => setDefaultCost(Number(e.target.value))}
            className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">
            Default price (Rs{unitOfMeasure === "meter" ? " per meter" : ""})
          </label>
          <input
            name="defaultPrice"
            type="number"
            min={0}
            value={defaultPrice}
            onChange={(e) => setDefaultPrice(Number(e.target.value))}
            className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="space-y-3 rounded-lg border p-4">
        <h2 className="font-medium">
          {unitOfMeasure === "meter" ? "Variants (color × label)" : "Variants (color × size)"}
        </h2>
        <ChipInput label="Colors" values={colors} onChange={setColors} />
        <ChipInput
          label={unitOfMeasure === "meter" ? "Labels (optional, e.g. bolt number)" : "Sizes"}
          values={sizes}
          onChange={setSizes}
        />

        {combos.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1">Include</th>
                <th className="py-1">Color</th>
                <th className="py-1">{unitOfMeasure === "meter" ? "Label" : "Size"}</th>
                <th className="py-1">Cost{unitOfMeasure === "meter" ? "/m" : ""}</th>
                <th className="py-1">Price{unitOfMeasure === "meter" ? "/m" : ""}</th>
              </tr>
            </thead>
            <tbody>
              {combos.map((c) => {
                const k = key(c.color, c.size);
                return (
                  <tr key={k} className="border-t">
                    <td className="py-1">
                      <input
                        type="checkbox"
                        checked={included[k] ?? true}
                        onChange={(e) =>
                          setIncluded((prev) => ({ ...prev, [k]: e.target.checked }))
                        }
                      />
                    </td>
                    <td className="py-1">{c.color || "—"}</td>
                    <td className="py-1">{c.size || "—"}</td>
                    <td className="py-1">
                      <input
                        type="number"
                        min={0}
                        defaultValue={defaultCost}
                        onChange={(e) =>
                          setOverrides((prev) => ({
                            ...prev,
                            [k]: {
                              price: prev[k]?.price ?? defaultPrice,
                              cost: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-24 rounded-md border px-2 py-1"
                      />
                    </td>
                    <td className="py-1">
                      <input
                        type="number"
                        min={0}
                        defaultValue={defaultPrice}
                        onChange={(e) =>
                          setOverrides((prev) => ({
                            ...prev,
                            [k]: {
                              cost: prev[k]?.cost ?? defaultCost,
                              price: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-24 rounded-md border px-2 py-1"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
      >
        {pending && <Loader2 className="mr-1.5 inline size-3.5 animate-spin" />}
        {pending ? "Saving…" : "Save product"}
      </button>
    </form>
  );
}
