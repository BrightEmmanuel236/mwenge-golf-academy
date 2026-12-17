import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { CONSENT_BUCKET, MEDIA_BUCKET, type MediaAsset, type MediaConsent, type MediaResult, type parseMediaUpload, type parseConsentUpload } from "./schemas";
import { sanitizeWebp } from "./sanitize";

type Db = SupabaseClient<Database>;
export async function storeMedia(db: Db, userId: string, input: ReturnType<typeof parseMediaUpload>): Promise<MediaResult<MediaAsset>> {
  const image = sanitizeWebp(new Uint8Array(await input.file.arrayBuffer()));
  const id = crypto.randomUUID(), path = `${id}.webp`;
  // RLS authorizes this caller before any elevated Storage operation. No caller path or upload_ready accepted.
  const { data: row, error } = await db.from("media_assets").insert({ ...input.metadata, id, storage_path: path, width: image.width, height: image.height,
    consent_status: input.metadata.source === "placeholder" ? "placeholder" : "pending", created_by: userId }).select("*").single();
  if (error || !row) return { ok: false, message: "Upload was not authorized. Check your staff sign-in and image details." };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const stored = await supabaseAdmin.storage.from(MEDIA_BUCKET).upload(path, image.bytes, { contentType: "image/webp", upsert: false, cacheControl: "0" });
  if (stored.error) return { ok: false, message: "The file was not stored. An incomplete private draft remains; archive it before trying again." };
  const ready = await supabaseAdmin.from("media_assets").update({ upload_ready: true }).eq("id", id).eq("created_by", userId).select("id").single();
  if (ready.error || !ready.data) {
    await supabaseAdmin.storage.from(MEDIA_BUCKET).remove([path]);
    return { ok: false, message: "The upload could not be confirmed. Nothing was published." };
  }
  const confirmed = await db.from("media_assets").select("*").eq("id", id).single();
  return confirmed.error || !confirmed.data ? { ok: false, message: "The file is private, but its record could not be loaded." } : { ok: true, data: confirmed.data };
}
export async function storeConsent(db: Db, userId: string, input: ReturnType<typeof parseConsentUpload>): Promise<MediaResult<MediaConsent>> {
  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const head = new TextDecoder().decode(bytes.subarray(0, 8));
  const tail = new TextDecoder().decode(bytes.subarray(Math.max(0, bytes.length - 1024)));
  if (!head.startsWith("%PDF-") || !tail.includes("%%EOF")) return { ok: false, message: "Choose a valid signed PDF document." };
  const id = crypto.randomUUID(), path = `${id}.pdf`;
  const { data: row, error } = await db.from("media_consents").insert({ ...input.metadata, id, document_path: path, created_by: userId }).select("*").single();
  if (error || !row) return { ok: false, message: "Consent was not stored. A safeguarding role is required; check whether this image already has a consent record." };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const stored = await supabaseAdmin.storage.from(CONSENT_BUCKET).upload(path, bytes, { contentType: "application/pdf", upsert: false, cacheControl: "0" });
  if (stored.error) return { ok: false, message: "The private document upload failed. The incomplete consent record requires review." };
  const { data, error: readyError } = await supabaseAdmin.from("media_consents").update({ document_ready: true }).eq("id", id).eq("created_by", userId).select("*").single();
  if (readyError || !data) { await supabaseAdmin.storage.from(CONSENT_BUCKET).remove([path]); return { ok: false, message: "The document upload could not be confirmed." }; }
  return { ok: true, data };
}
