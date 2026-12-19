import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  consentActionSchema,
  mediaActionSchema,
  mediaEditSchema,
  mediaIdSchema,
  mediaListSchema,
  parseConsentUpload,
  parseMediaUpload,
  publishedMediaListSchema,
} from "./media/schemas";

// Scoped bearer attachment: leaves the existing app-wide CSRF and staff gate unchanged.
const mediaSession = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data } = await supabase.auth.getSession();
    return next({
      headers: data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {},
    });
  })
  .server(async ({ next }) => {
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "private, no-store");
    return next();
  });
const auth = [mediaSession, requireSupabaseAuth] as const;
export const uploadMedia = createServerFn({ method: "POST" })
  .middleware(auth)
  .inputValidator(parseMediaUpload)
  .handler(async ({ data, context }) => {
    const { storeMedia } = await import("./media/storage.server");
    return storeMedia(context.supabase, context.userId, data);
  });
export const uploadMediaConsent = createServerFn({ method: "POST" })
  .middleware(auth)
  .inputValidator(parseConsentUpload)
  .handler(async ({ data, context }) => {
    const { storeConsent } = await import("./media/storage.server");
    return storeConsent(context.supabase, context.userId, data);
  });
export const listAdminMedia = createServerFn({ method: "GET" })
  .middleware(auth)
  .inputValidator((v: unknown) => mediaListSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { listMedia } = await import("./media/admin.server");
    return listMedia(context.supabase, data);
  });
export const getAdminMedia = createServerFn({ method: "GET" })
  .middleware(auth)
  .inputValidator((v: unknown) => mediaIdSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { getMedia } = await import("./media/admin.server");
    return getMedia(context.supabase, data.id);
  });
export const saveMediaMetadata = createServerFn({ method: "POST" })
  .middleware(auth)
  .inputValidator((v: unknown) => mediaEditSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { editMedia } = await import("./media/admin.server");
    return editMedia(context.supabase, data);
  });
export const changeMediaStatus = createServerFn({ method: "POST" })
  .middleware(auth)
  .inputValidator((v: unknown) => mediaActionSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { actOnMedia } = await import("./media/admin.server");
    return actOnMedia(context.supabase, data);
  });
export const getMediaPreview = createServerFn({ method: "GET" })
  .middleware(auth)
  .inputValidator((v: unknown) => mediaIdSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { previewMedia } = await import("./media/admin.server");
    return previewMedia(context.supabase, data.id);
  });
export const getMediaConsent = createServerFn({ method: "GET" })
  .middleware(auth)
  .inputValidator((v: unknown) => mediaIdSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { getConsent } = await import("./media/admin.server");
    return getConsent(context.supabase, data.id);
  });
export const changeMediaConsent = createServerFn({ method: "POST" })
  .middleware(auth)
  .inputValidator((v: unknown) => consentActionSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { actOnConsent } = await import("./media/admin.server");
    return actOnConsent(context.supabase, context.userId, data);
  });
export const getConsentDocument = createServerFn({ method: "GET" })
  .middleware(auth)
  .inputValidator((v: unknown) => mediaIdSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { previewConsent } = await import("./media/admin.server");
    return previewConsent(context.supabase, data.id);
  });

/** Public, consent-filtered DTOs only. No private paths, consent records or approver identities. */
export const getPublishedMediaList = createServerFn({ method: "GET" })
  .inputValidator((v: unknown) => publishedMediaListSchema.parse(v))
  .handler(async ({ data }) => {
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "no-store");
    const { listPublishedMedia } = await import("./media/public.server");
    return listPublishedMedia(data);
  });
