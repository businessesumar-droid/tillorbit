"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { updateAvatar } from "./actions";

export function AvatarUploader({ currentUrl }: { currentUrl: string | null }) {
  const router = useRouter();
  const [preview, setPreview] = useState<string | null>(currentUrl);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (file.size > 2 * 1024 * 1024) {
      setError("Photo must be smaller than 2MB.");
      return;
    }

    setPending(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Not signed in.");
      setPending(false);
      return;
    }

    const ext = file.name.split(".").pop() ?? "jpg";
    const path = `${user.id}/avatar.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(path, file, { upsert: true });
    if (uploadError) {
      setError("Could not upload photo.");
      setPending(false);
      return;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("avatars").getPublicUrl(path);
    // Cache-bust so the new photo shows immediately, even though the
    // path (and therefore URL) is the same as any previous upload.
    const bustedUrl = `${publicUrl}?t=${Date.now()}`;

    const result = await updateAvatar(bustedUrl);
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
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- avatar URL comes from Supabase Storage, not a known-size static asset, so next/image's domain/size config isn't worth it here.
          <img src={preview} alt="" className="size-full object-cover" />
        ) : (
          <UserRound className="size-7 text-muted-foreground" />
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
          {pending ? "Uploading…" : "Upload photo"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={onFileChange}
          className="hidden"
        />
        {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
        <p className="mt-1 text-xs text-muted-foreground">JPG or PNG, up to 2MB.</p>
      </div>
    </div>
  );
}
