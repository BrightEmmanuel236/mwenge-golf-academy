import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export const MEDIA_BUCKET = "media-originals";
export const CONSENT_BUCKET = "consent-documents";
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_EDGE = 3000;
export const PREVIEW_SECONDS = 60;
export const mediaCategories = [
  "general",
  "gallery",
  "events",
  "impact",
  "programs",
  "news",
  "team",
  "equipment",
] as const;
export const mediaMetadataSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    alt_text: z.string().trim().min(1).max(500),
    caption: z.string().trim().max(1000).default(""),
    credit: z.string().trim().max(300).default(""),
    source: z.enum(["academy", "licensed", "placeholder"]).default("academy"),
    license_ref: z.string().trim().max(500).default(""),
    focal_x: z.number().min(0).max(100).default(50),
    focal_y: z.number().min(0).max(100).default(50),
    tags: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
    category: z.enum(mediaCategories).default("general"),
    is_minor: z.boolean().default(true),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.source === "licensed" && (!v.credit || !v.license_ref))
      ctx.addIssue({
        code: "custom",
        path: ["license_ref"],
        message: "Licensed images need a credit and licence reference.",
      });
  });
export const mediaIdSchema = z.object({ id: z.string().uuid() }).strict();
export const mediaEditSchema = z
  .object({ id: z.string().uuid(), metadata: mediaMetadataSchema })
  .strict();
export const mediaActionSchema = z
  .object({
    id: z.string().uuid(),
    action: z.enum(["publish", "unpublish", "archive", "approve", "revoke", "verify-non-minor"]),
  })
  .strict();
export const mediaListSchema = z
  .object({
    page: z.number().int().min(0).max(400).default(0),
    category: z.enum(mediaCategories).optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
    source: z.enum(["academy", "licensed", "placeholder"]).optional(),
    consent_status: z.enum(["verified", "pending", "placeholder"]).optional(),
    tag: z.string().trim().min(1).max(50).optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(v + "T00:00:00Z");
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, "Enter a valid date.");
export const consentMetadataSchema = z
  .object({
    media_id: z.string().uuid(),
    guardian_name: z.string().trim().min(1).max(160),
    relationship: z.string().trim().min(1).max(80),
    signed_on: isoDate,
    expires_on: isoDate,
    photo_scope: z.boolean(),
  })
  .strict()
  .refine((v) => v.expires_on > v.signed_on, {
    path: ["expires_on"],
    message: "Expiry must follow the signed date.",
  });
export const consentActionSchema = z
  .object({ id: z.string().uuid(), action: z.enum(["verify", "withdraw"]) })
  .strict();
export type MediaMetadata = z.output<typeof mediaMetadataSchema>;
export type MediaListInput = z.input<typeof mediaListSchema>;
export type MediaAsset = Database["public"]["Tables"]["media_assets"]["Row"];
export type MediaConsent = Database["public"]["Tables"]["media_consents"]["Row"];
export type PublishedMedia = Database["public"]["Functions"]["published_media"]["Returns"][number];
export type MediaResult<T> = { ok: true; data: T } | { ok: false; message: string };

function uploadMetadata(input: FormData): unknown {
  const value = input.get("metadata");
  if (typeof value !== "string" || value.length > 10_000)
    throw new Error("Upload details are missing or too long.");
  return JSON.parse(value);
}

export function parseMediaUpload(input: unknown) {
  if (!(input instanceof FormData)) throw new Error("Upload must use FormData.");
  const file = input.get("file");
  if (
    !(file instanceof Blob) ||
    file.type !== "image/webp" ||
    !file.size ||
    file.size > MAX_UPLOAD_BYTES
  )
    throw new Error("Upload a processed WebP image up to 5 MB.");
  return { file, metadata: mediaMetadataSchema.parse(uploadMetadata(input)) };
}
export function parseConsentUpload(input: unknown) {
  if (!(input instanceof FormData)) throw new Error("Upload must use FormData.");
  const file = input.get("file");
  if (
    !(file instanceof Blob) ||
    file.type !== "application/pdf" ||
    !file.size ||
    file.size > MAX_UPLOAD_BYTES
  )
    throw new Error("Upload a signed PDF up to 5 MB.");
  return { file, metadata: consentMetadataSchema.parse(uploadMetadata(input)) };
}

export const publishedMediaListSchema = z
  .object({
    category: z.enum(mediaCategories).optional(),
    page: z.number().int().min(0).max(400).default(0),
  })
  .strict();
