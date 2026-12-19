import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import {
  CONSENT_BUCKET,
  MEDIA_BUCKET,
  PREVIEW_SECONDS,
  type MediaAsset,
  type MediaConsent,
  type MediaResult,
  type mediaListSchema,
  type mediaEditSchema,
  type mediaActionSchema,
  type consentActionSchema,
} from "./schemas";

type Db = SupabaseClient<Database>;
const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });
export async function listMedia(
  db: Db,
  input: z.output<typeof mediaListSchema>,
): Promise<MediaResult<{ rows: MediaAsset[]; total: number }>> {
  let q = db.from("media_assets").select("*", { count: "exact" });
  if (input.category) q = q.eq("category", input.category);
  if (input.status) q = q.eq("status", input.status);
  if (input.source) q = q.eq("source", input.source);
  if (input.consent_status) q = q.eq("consent_status", input.consent_status);
  if (input.tag) q = q.contains("tags", [input.tag]);
  if (input.search) q = q.ilike("title", `%${input.search.replace(/[\\%_]/g, "\\$&")}%`);
  const { data, error, count } = await q
    .order("created_at", { ascending: false })
    .order("id")
    .range(input.page * 25, input.page * 25 + 24);
  return error
    ? fail("Media could not be loaded.")
    : { ok: true, data: { rows: data, total: count ?? 0 } };
}
export async function getMedia(db: Db, id: string): Promise<MediaResult<MediaAsset>> {
  const { data, error } = await db.from("media_assets").select("*").eq("id", id).maybeSingle();
  return error || !data ? fail("Media was not found or is not accessible.") : { ok: true, data };
}
export async function editMedia(
  db: Db,
  input: z.output<typeof mediaEditSchema>,
): Promise<MediaResult<MediaAsset>> {
  const { data, error } = await db
    .from("media_assets")
    .update(input.metadata)
    .eq("id", input.id)
    .select("*")
    .maybeSingle();
  return error || !data
    ? fail("The media was not changed. Check your access and the image details.")
    : { ok: true, data };
}
export async function actOnMedia(
  db: Db,
  input: z.output<typeof mediaActionSchema>,
): Promise<MediaResult<MediaAsset>> {
  const patch =
    input.action === "approve"
      ? { safeguarding_approved: true }
      : input.action === "revoke"
        ? { safeguarding_approved: false, consent_status: "pending", status: "draft" }
        : input.action === "verify-non-minor"
          ? { consent_status: "verified" }
          : {
              status:
                input.action === "publish"
                  ? "published"
                  : input.action === "archive"
                    ? "archived"
                    : "draft",
            };
  // Non-minor verification cannot be used to self-verify a minor, even by a lead.
  let q = db.from("media_assets").update(patch).eq("id", input.id);
  if (input.action === "verify-non-minor") q = q.eq("is_minor", false);
  const { data, error } = await q.select("*").maybeSingle();
  return error || !data
    ? fail(
        "The media was not changed. Publication requires a processed image, valid consent and the appropriate approval.",
      )
    : { ok: true, data };
}
export async function previewMedia(
  db: Db,
  id: string,
): Promise<MediaResult<{ url: string; expiresIn: number }>> {
  const record = await getMedia(db, id);
  if (!record.ok || !record.data.upload_ready) return fail("The private preview is unavailable.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(record.data.storage_path, PREVIEW_SECONDS);
  return error
    ? fail("The private preview is unavailable.")
    : { ok: true, data: { url: data.signedUrl, expiresIn: PREVIEW_SECONDS } };
}
/** id is a MEDIA id, never exposes a consent to a content manager. */
export async function getConsent(db: Db, id: string): Promise<MediaResult<MediaConsent | null>> {
  const { data, error } = await db
    .from("media_consents")
    .select("*")
    .eq("media_id", id)
    .maybeSingle();
  return error ? fail("Consent could not be loaded.") : { ok: true, data };
}
export async function actOnConsent(
  db: Db,
  userId: string,
  input: z.output<typeof consentActionSchema>,
): Promise<MediaResult<MediaConsent>> {
  const patch =
    input.action === "withdraw"
      ? { withdrawn_at: new Date().toISOString() }
      : { verified_by: userId, verified_at: new Date().toISOString() };
  const { data, error } = await db
    .from("media_consents")
    .update(patch)
    .eq("id", input.id)
    .select("*")
    .maybeSingle();
  return error || !data
    ? fail("Consent was not changed. A safeguarding role and uploaded document are required.")
    : { ok: true, data };
}
/** id is a CONSENT id. Signed URLs are never included in public content or stored in Query cache beyond expiry. */
export async function previewConsent(
  db: Db,
  id: string,
): Promise<MediaResult<{ url: string; expiresIn: number }>> {
  const { data: record, error: lookup } = await db
    .from("media_consents")
    .select("document_path,document_ready")
    .eq("id", id)
    .maybeSingle();
  if (lookup || !record?.document_ready) return fail("The consent document is not accessible.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.storage
    .from(CONSENT_BUCKET)
    .createSignedUrl(record.document_path, PREVIEW_SECONDS, { download: "consent.pdf" });
  return error
    ? fail("The consent document is not accessible.")
    : { ok: true, data: { url: data.signedUrl, expiresIn: PREVIEW_SECONDS } };
}
