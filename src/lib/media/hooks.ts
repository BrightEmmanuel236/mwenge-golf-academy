import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  changeMediaConsent,
  changeMediaStatus,
  getConsentDocument,
  getMediaPreview,
  saveMediaMetadata,
  uploadMedia,
  uploadMediaConsent,
} from "@/lib/media.functions";
import type { z } from "zod";
import type { mediaActionSchema, mediaEditSchema, consentActionSchema } from "./schemas";
import { mediaKeys } from "./queries";

/** Results deliberately retain ok:false; the UI must not treat a resolved promise as a successful save. */
export function useMediaActions() {
  const cache = useQueryClient();
  const upload = useServerFn(uploadMedia),
    consentUpload = useServerFn(uploadMediaConsent);
  const edit = useServerFn(saveMediaMetadata),
    status = useServerFn(changeMediaStatus),
    consent = useServerFn(changeMediaConsent);
  const refresh = async () => {
    await Promise.all([
      cache.invalidateQueries({ queryKey: mediaKeys.all }),
      cache.invalidateQueries({ queryKey: ["gallery"] }),
    ]);
  };
  return {
    upload: useMutation({ mutationFn: (data: FormData) => upload({ data }), onSuccess: refresh }),
    uploadConsent: useMutation({
      mutationFn: (data: FormData) => consentUpload({ data }),
      onSuccess: refresh,
    }),
    saveMetadata: useMutation({
      mutationFn: (data: z.input<typeof mediaEditSchema>) => edit({ data }),
      onSuccess: refresh,
    }),
    changeStatus: useMutation({
      mutationFn: (data: z.input<typeof mediaActionSchema>) => status({ data }),
      onSuccess: refresh,
    }),
    changeConsent: useMutation({
      mutationFn: (data: z.input<typeof consentActionSchema>) => consent({ data }),
      onSuccess: refresh,
    }),
    // Preview links stay out of Query cache; request on demand and discard after 60 seconds.
    preview: useServerFn(getMediaPreview),
    consentDocument: useServerFn(getConsentDocument),
  };
}
