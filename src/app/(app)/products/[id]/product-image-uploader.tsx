"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ImagePlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { updateProductImage } from "../actions";

export function ProductImageUploader({
  productId,
  storeId,
  currentUrl,
}: {
  productId: string;
  storeId: string;
  currentUrl: string | null;
}) {
  const router = useRouter();
  const [preview, setPreview] = useState<string | null>(currentUrl);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (file.size > 3 * 1024 * 1024) {
      setError("Photo must be smaller than 3MB.");
      return;
    }

    setPending(true);
    const supabase = createClient();
    const ext = file.name.split(".").pop() ?? "jpg";
    const path = `${storeId}/${productId}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("product-images")
      .upload(path, file, { upsert: true });
    if (uploadError) {
      setError("Could not upload photo.");
      setPending(false);
      return;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("product-images").getPublicUrl(path);
    const bustedUrl = `${publicUrl}?t=${Date.now()}`;

    const result = await updateProductImage(productId, bustedUrl);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setPreview(bustedUrl);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-4">
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- product photo URL comes from Supabase Storage / Shopify, not a known-size static asset.
          <img src={preview} alt="" className="size-full object-cover" />
        ) : (
          <ImagePlus className="size-6 text-muted-foreground" />
        )}
      </div>
      <div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={pending}
          className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
        >
          {pending && <Loader2 className="mr-1.5 inline size-3.5 animate-spin" />}
          {pending ? "Uploading…" : preview ? "Change photo" : "Upload photo"}
        </button>
        {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
        <p className="mt-1 text-xs text-muted-foreground">
          Shown in the till&apos;s quick-add grid and the products list.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={onFileChange}
          className="hidden"
        />
      </div>
    </div>
  );
}
