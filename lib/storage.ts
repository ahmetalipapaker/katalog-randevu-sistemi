import { createAdminClient } from "@/lib/supabase/admin";

const MEDIA_BUCKET = "business-media";
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
// The extension is looked up from this validated set, never from the
// client-supplied file name — a client can claim any name/type it wants,
// and the file is stored in a public bucket, so deriving the stored path's
// extension from attacker-controlled input is an unrestricted-upload risk
// (e.g. a file claiming to be an image but named "x.html").
export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

// Uses the service-role client because @supabase/ssr's server client never
// forwards the user's session to the Storage API (auth.uid() reads NULL
// there), so RLS-based ownership checks on storage.objects always fail.
// Callers must verify the caller owns the resource at `pathWithoutExt`'s
// business id (its first path segment) before calling this.
export async function uploadImage(
  pathWithoutExt: string,
  file: File
): Promise<{ url: string | null; error: string | null }> {
  const extension = ALLOWED_IMAGE_TYPES[file.type];
  if (!extension) {
    return { url: null, error: "Sadece PNG, JPEG, WEBP veya GIF görsel yükleyebilirsiniz." };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { url: null, error: "Görsel en fazla 2 MB olabilir." };
  }

  const admin = createAdminClient();
  const path = `${pathWithoutExt}.${extension}`;
  const { error: uploadError } = await admin.storage
    .from(MEDIA_BUCKET)
    .upload(path, file, { upsert: true, cacheControl: "3600", contentType: file.type });

  if (uploadError) {
    return { url: null, error: uploadError.message };
  }

  const { data } = admin.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  // Cache-bust so the browser/CDN doesn't keep serving the old file at the same path.
  return { url: `${data.publicUrl}?v=${Date.now()}`, error: null };
}

// Best-effort cleanup when a business is deleted. Only goes two levels
// deep (the business folder itself, plus its items/ subfolder) because
// that's the only nesting uploadImage() ever creates — logo/cover files
// live directly under the business id, item photos one level under
// items/. Errors are swallowed: an orphaned file is a storage-cost
// annoyance, not a reason to fail the deletion the caller already
// committed to.
export async function deleteBusinessMedia(businessId: string): Promise<void> {
  const admin = createAdminClient();
  const bucket = admin.storage.from(MEDIA_BUCKET);

  try {
    const [{ data: topLevel }, { data: items }] = await Promise.all([
      bucket.list(businessId),
      bucket.list(`${businessId}/items`),
    ]);

    const paths = [
      ...(topLevel ?? []).filter((f) => f.id).map((f) => `${businessId}/${f.name}`),
      ...(items ?? []).filter((f) => f.id).map((f) => `${businessId}/items/${f.name}`),
    ];

    if (paths.length > 0) {
      await bucket.remove(paths);
    }
  } catch {
    // Cleanup is best-effort — see comment above.
  }
}
