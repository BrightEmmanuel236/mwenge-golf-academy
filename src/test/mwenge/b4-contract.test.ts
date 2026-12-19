import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
const state = vi.hoisted(() => ({
  user: [] as { data: unknown; error: unknown; count?: number }[],
  elevated: [] as { data: unknown; error: unknown }[],
  calls: [] as [string, unknown][],
  signed: { data: { signedUrl: "private-preview" }, error: null as unknown },
  uploadError: null as unknown,
  rpc: [] as { data: unknown; error: unknown }[],
  download: { data: new Blob(["pixels"], { type: "image/webp" }), error: null as unknown },
}));
function builder(queue: typeof state.user, prefix: string) {
  const b: Record<string, unknown> = {};
  for (const name of ["select", "eq", "order", "range", "update", "insert", "contains", "ilike"])
    b[name] = (...args: unknown[]) => {
      state.calls.push([`${prefix}:${name}`, args]);
      return b;
    };
  const result = () => Promise.resolve(queue.shift() ?? { data: null, error: null });
  b["single"] = result;
  b["maybeSingle"] = result;
  b["then"] = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    result().then(resolve, reject);
  return b;
}
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => builder(state.elevated, `admin:${table}`),
    rpc: (name: string, args: unknown) => {
      state.calls.push([`rpc:${name}`, args]);
      const p = Promise.resolve(state.rpc.shift() ?? { data: [], error: null });
      return Object.assign(p, { single: () => p });
    },
    storage: {
      from: (bucket: string) => ({
        createSignedUrl: (...args: unknown[]) => {
          state.calls.push([`sign:${bucket}`, args]);
          return Promise.resolve(state.signed);
        },
        upload: (...args: unknown[]) => {
          state.calls.push([`upload:${bucket}`, args]);
          return Promise.resolve({ data: {}, error: state.uploadError });
        },
        remove: (...args: unknown[]) => {
          state.calls.push([`remove:${bucket}`, args]);
          return Promise.resolve({ error: null });
        },
        download: (...args: unknown[]) => {
          state.calls.push([`download:${bucket}`, args]);
          return Promise.resolve(state.download);
        },
      }),
    },
  },
}));
import { actOnMedia, previewConsent, previewMedia } from "@/lib/media/admin.server";
import { storeMedia } from "@/lib/media/storage.server";
import { deliverMedia } from "@/lib/media/public.server";
import { mediaMetadataSchema } from "@/lib/media/schemas";
import { toPublishedGalleryItem } from "@/lib/media/public";
const db = {
  from: (table: string) => builder(state.user, `user:${table}`),
} as unknown as SupabaseClient<Database>;
const id = "00000000-0000-4000-8000-000000000001";
const published = {
  id,
  title: "Training",
  alt_text: "Golf practice",
  caption: "",
  credit: "",
  source: "academy",
  focal_x: 50,
  focal_y: 50,
  width: 1,
  height: 1,
  category: "gallery",
};
beforeEach(() => {
  state.calls = [];
  state.user = [];
  state.elevated = [];
  state.rpc = [];
  state.uploadError = null;
  state.signed.error = null;
  state.download.error = null;
});
describe("B4 TypeScript contract", () => {
  it("never reports a zero-row mutation as a successful save", async () => {
    state.user.push({ data: null, error: null });
    expect((await actOnMedia(db, { id, action: "publish" })).ok).toBe(false);
  });
  it("non-minor verification is filtered on the actual stored flag", async () => {
    state.user.push({ data: {}, error: null });
    await actOnMedia(db, { id, action: "verify-non-minor" });
    expect(state.calls).toContainEqual(["user:media_assets:eq", ["is_minor", false]]);
  });
  it("does not mint a link before the caller's RLS lookup succeeds", async () => {
    state.user.push({ data: null, error: null });
    expect((await previewMedia(db, id)).ok).toBe(false);
    state.user.push({ data: null, error: null });
    expect((await previewConsent(db, id)).ok).toBe(false);
    expect(state.calls.some(([n]) => n.startsWith("sign:"))).toBe(false);
  });
  it("mints only 60-second links after an authorized lookup", async () => {
    state.user.push({ data: { upload_ready: true, storage_path: `${id}.webp` }, error: null });
    expect(await previewMedia(db, id)).toEqual({
      ok: true,
      data: { url: "private-preview", expiresIn: 60 },
    });
    expect(state.calls).toContainEqual(["sign:media-originals", [`${id}.webp`, 60]]);
  });
  it("keeps consent details out of public gallery DTOs", () => {
    const item = toPublishedGalleryItem(published);
    expect(item.media.src).toBe(`/api/media/${id}`);
    expect(item).not.toHaveProperty("consent");
    expect(() => toPublishedGalleryItem({ ...published, source: "licensed" })).toThrow();
  });
});
// Minimal single-frame WebP container; sanitizer tests independently cover metadata chunks.
const webp = new Uint8Array([
  82, 73, 70, 70, 18, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 76, 5, 0, 0, 0, 47, 0, 0, 0, 0, 0,
]);
const input = () => ({
  file: new File([webp], "normalized.webp", { type: "image/webp" }),
  metadata: mediaMetadataSchema.parse({ title: "Training", alt_text: "Practice", is_minor: false }),
});
describe("B4 authorized upload", () => {
  it("denies upload before touching elevated Storage when RLS rejects the draft", async () => {
    state.user.push({ data: null, error: { message: "denied" } });
    expect((await storeMedia(db, "staff", input())).ok).toBe(false);
    expect(state.calls.some(([n]) => n.startsWith("upload:"))).toBe(false);
  });
  it("reports Storage failure without claiming a completed upload", async () => {
    state.user.push({ data: { id }, error: null });
    state.uploadError = { message: "failed" };
    expect((await storeMedia(db, "staff", input())).ok).toBe(false);
  });
  it("removes the file if the database cannot confirm the upload", async () => {
    state.user.push({ data: { id }, error: null });
    state.elevated.push({ data: null, error: { message: "failed" } });
    expect((await storeMedia(db, "staff", input())).ok).toBe(false);
    expect(state.calls.some(([n]) => n === "remove:media-originals")).toBe(true);
  });
  it("returns success only after Storage and the confirmed caller-visible row", async () => {
    state.user.push(
      { data: { id }, error: null },
      { data: { id, upload_ready: true }, error: null },
    );
    state.elevated.push({ data: { id }, error: null });
    expect(await storeMedia(db, "staff", input())).toEqual({
      ok: true,
      data: { id, upload_ready: true },
    });
    const upload = state.calls.find(([n]) => n === "upload:media-originals")?.[1] as unknown[];
    expect(String(upload[0])).toMatch(/^[0-9a-f-]{36}\.webp$/);
    expect(upload[1]).toEqual(webp);
  });
});
describe("B4 public delivery", () => {
  it("returns 404 without downloading private/unapproved images", async () => {
    state.rpc.push({ data: [], error: null });
    const r = await deliverMedia(id);
    expect(r.status).toBe(404);
    expect(state.calls.some(([n]) => n.startsWith("download:"))).toBe(false);
  });
  it("rechecks withdrawal after downloading and sends no cached bytes", async () => {
    state.rpc.push({ data: [published], error: null }, { data: [], error: null });
    const r = await deliverMedia(id);
    expect(r.status).toBe(404);
    expect(r.headers.get("Cache-Control")).toContain("no-store");
  });
  it("delivers approved pixels, never a signed public Storage URL", async () => {
    state.rpc.push({ data: [published], error: null }, { data: [published], error: null });
    const r = await deliverMedia(id);
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("image/webp");
    expect(await r.text()).toBe("pixels");
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(state.calls.some(([n]) => n.startsWith("sign:"))).toBe(false);
  });
});
