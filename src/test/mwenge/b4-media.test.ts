import { describe, expect, it } from "vitest";
import { canClearMedia, canPublishMedia, validPhotoConsent } from "@/lib/media/gates";
import {
  mediaMetadataSchema,
  consentMetadataSchema,
  mediaListSchema,
  parseMediaUpload,
  type MediaAsset,
  type MediaConsent,
} from "@/lib/media/schemas";
import { sanitizeWebp } from "@/lib/media/sanitize";

const now = new Date("2026-12-16T10:00:00Z");
const image: MediaAsset = {
  id: "00000000-0000-4000-8000-000000000001",
  reference: "MGA-MED-test",
  storage_path: "test.webp",
  title: "Training",
  alt_text: "Golf training",
  caption: "",
  credit: "",
  source: "academy",
  license_ref: "",
  focal_x: 50,
  focal_y: 50,
  width: 1,
  height: 1,
  tags: [],
  category: "gallery",
  consent_status: "verified",
  is_minor: true,
  safeguarding_approved: true,
  approved_by: "lead",
  approved_at: now.toISOString(),
  status: "draft",
  upload_ready: true,
  created_by: "lead",
  created_at: now.toISOString(),
  updated_at: now.toISOString(),
};
const consent: MediaConsent = {
  id: "consent",
  reference: "MGA-CNS-test",
  media_id: image.id,
  document_path: "test.pdf",
  guardian_name: "Guardian",
  relationship: "Parent",
  signed_on: "2026-12-01",
  expires_on: "2027-12-01",
  photo_scope: true,
  withdrawn_at: null,
  document_ready: true,
  verified_by: "lead",
  verified_at: now.toISOString(),
  created_by: "lead",
  created_at: now.toISOString(),
  updated_at: now.toISOString(),
};
describe("B4 consent and approval gates (PRD 7.7)", () => {
  it("requires aal2 and a safeguarding role for clearance", () => {
    expect(canClearMedia(["super_admin"], "aal2")).toBe(true);
    expect(canClearMedia(["safeguarding_lead"], "aal2")).toBe(true);
    expect(canClearMedia(["super_admin"], "aal1")).toBe(false);
    expect(canClearMedia(["academy_admin", "content_manager"], "aal2")).toBe(false);
  });
  it("requires uploaded, verified, scoped consent", () => {
    expect(validPhotoConsent(consent, now)).toBe(true);
    for (const patch of [
      { document_ready: false },
      { photo_scope: false },
      { verified_by: null },
      { verified_at: null },
      { withdrawn_at: now.toISOString() },
      { expires_on: "2026-12-16" },
      { signed_on: "2027-01-01" },
    ])
      expect(validPhotoConsent({ ...consent, ...patch }, now)).toBe(false);
    expect(validPhotoConsent(null, now)).toBe(false);
  });
  it("requires live consent AND stamped safeguarding clearance for minors", () => {
    expect(canPublishMedia(image, consent, now)).toBe(true);
    expect(canPublishMedia(image, null, now)).toBe(false);
    for (const patch of [
      { safeguarding_approved: false },
      { approved_by: null },
      { approved_at: null },
      { consent_status: "pending" },
      { consent_status: "placeholder" },
      { upload_ready: false },
      { status: "archived" },
    ])
      expect(canPublishMedia({ ...image, ...patch }, consent, now)).toBe(false);
  });
  it("adult images still require verification and authentic event/gallery/impact sources", () => {
    expect(
      canPublishMedia({ ...image, is_minor: false, safeguarding_approved: false }, null, now),
    ).toBe(true);
    expect(canPublishMedia({ ...image, is_minor: false, source: "placeholder" }, null, now)).toBe(
      false,
    );
    const licensed = {
      ...image,
      is_minor: false,
      source: "licensed",
      credit: "Photographer",
      license_ref: "Licence",
    };
    for (const category of ["gallery", "events", "impact", "news"])
      expect(canPublishMedia({ ...licensed, category }, null, now)).toBe(false);
    expect(canPublishMedia({ ...licensed, category: "general" }, null, now)).toBe(true);
    expect(canPublishMedia({ ...licensed, category: "general", license_ref: "" }, null, now)).toBe(
      false,
    );
  });
});
describe("B4 validation", () => {
  it("defaults to minor and rejects blank alt text, invalid focal points and privilege fields", () => {
    const valid = { title: "Training", alt_text: "Practice" };
    expect(mediaMetadataSchema.parse(valid).is_minor).toBe(true);
    for (const patch of [
      { alt_text: " " },
      { focal_x: -1 },
      { focal_y: 101 },
      { approved_by: "someone" },
      { upload_ready: true },
      { storage_path: "child-name.webp" },
      { tags: Array(21).fill("tag") },
      { source: "licensed" },
    ])
      expect(mediaMetadataSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
  it("rejects invalid consent dates and expiry before signing", () => {
    const c = {
      media_id: image.id,
      guardian_name: "Parent",
      relationship: "Parent",
      signed_on: "2026-12-01",
      expires_on: "2027-12-01",
      photo_scope: true,
    };
    expect(consentMetadataSchema.safeParse(c).success).toBe(true);
    expect(consentMetadataSchema.safeParse({ ...c, expires_on: "2026-02-30" }).success).toBe(false);
    expect(consentMetadataSchema.safeParse({ ...c, expires_on: "2026-12-01" }).success).toBe(false);
  });
  it("accepts only bounded normalized WebP uploads", () => {
    const form = new FormData();
    form.set("metadata", JSON.stringify({ title: "Training", alt_text: "Practice" }));
    form.set("file", new Blob(["jpeg"], { type: "image/jpeg" }));
    expect(() => parseMediaUpload(form)).toThrow();
    form.set("file", new Blob(["webp"], { type: "image/webp" }));
    expect(parseMediaUpload(form).metadata.title).toBe("Training");
    expect(mediaListSchema.safeParse({ page: 401 }).success).toBe(false);
  });
});
function chunk(name: string, data: Uint8Array) {
  const out = new Uint8Array(8 + data.length + (data.length & 1));
  out.set(new TextEncoder().encode(name));
  new DataView(out.buffer).setUint32(4, data.length, true);
  out.set(data, 8);
  return out;
}
function webp(chunks: Uint8Array[]) {
  const result = new Uint8Array(12 + chunks.reduce((n, c) => n + c.length, 0));
  result.set(new TextEncoder().encode("RIFF"));
  result.set(new TextEncoder().encode("WEBP"), 8);
  new DataView(result.buffer).setUint32(4, result.length - 8, true);
  let at = 12;
  for (const c of chunks) {
    result.set(c, at);
    at += c.length;
  }
  return result;
}
const pixels = chunk("VP8L", new Uint8Array([0x2f, 0, 0, 0, 0]));
describe("B4 metadata stripping", () => {
  it("removes EXIF GPS, XMP, ICC and unknown chunks without changing pixel chunks", () => {
    const dirty = webp([
      chunk("EXIF", new TextEncoder().encode("GPS secret")),
      pixels,
      chunk("XMP ", new TextEncoder().encode("location")),
      chunk("ICCP", new Uint8Array([1, 2])),
      chunk("evil", new Uint8Array([3])),
    ]);
    const clean = sanitizeWebp(dirty);
    expect(clean.width).toBe(1);
    expect(clean.height).toBe(1);
    expect(clean.bytes).toEqual(webp([pixels]));
  });
  it("rejects animation, truncated payloads, duplicate frames and oversized dimensions", () => {
    expect(() => sanitizeWebp(webp([pixels, chunk("ANIM", new Uint8Array(6))]))).toThrow();
    expect(() => sanitizeWebp(webp([pixels, pixels]))).toThrow();
    expect(() => sanitizeWebp(webp([pixels]).subarray(0, 20))).toThrow();
    const data = new Uint8Array(5);
    data[0] = 0x2f;
    new DataView(data.buffer).setUint32(1, 3000, true);
    expect(() => sanitizeWebp(webp([chunk("VP8L", data)]))).toThrow();
  });
  it("removes metadata flags and rejects canvas/pixel dimension disagreement", () => {
    const header = new Uint8Array(10);
    header[0] = 0x2c;
    const clean = sanitizeWebp(webp([chunk("VP8X", header), pixels]));
    expect(clean.bytes[20]).toBe(0);
    header[4] = 1;
    expect(() => sanitizeWebp(webp([chunk("VP8X", header), pixels]))).toThrow();
  });
});
