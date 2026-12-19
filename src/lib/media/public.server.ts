import { mediaIdSchema, type PublishedMedia } from "./schemas";
/** The only elevated public read is this bounded, safe projection; the SQL gate checks live consent. */
export async function publishedMedia(id: string): Promise<PublishedMedia | null> {
  if (!mediaIdSchema.safeParse({ id }).success) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("published_media", { _id: id });
  return error ? null : (data[0] ?? null);
}
export async function deliverMedia(id: string): Promise<Response> {
  const headers = {
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "X-Robots-Tag": "noindex",
  };
  const asset = await publishedMedia(id);
  if (!asset) return new Response("Not found", { status: 404, headers });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.storage
    .from("media-originals")
    .download(`${asset.id}.webp`);
  if (error || !data) return new Response("Not found", { status: 404, headers });
  // Recheck after Storage I/O to avoid returning an asset withdrawn during download.
  if (!(await publishedMedia(id))) return new Response("Not found", { status: 404, headers });
  return new Response(data, { headers: { ...headers, "Content-Type": "image/webp" } });
}

export async function listPublishedMedia(input: {
  category?: string | undefined;
  page: number;
}): Promise<import("./schemas").MediaResult<PublishedMedia[]>> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("published_media", {
      ...(input.category ? { _category: input.category } : {}),
      _offset: input.page * 25,
    });
    return error
      ? { ok: false, message: "Published media is temporarily unavailable." }
      : { ok: true, data };
  } catch {
    return { ok: false, message: "Published media is temporarily unavailable." };
  }
}
