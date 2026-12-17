import { queryOptions } from "@tanstack/react-query";
import { getAdminMedia, getMediaConsent, listAdminMedia } from "@/lib/media.functions";
import type { MediaListInput } from "./schemas";
export const mediaKeys = { all: ["admin-media"] as const, list: (input: MediaListInput) => ["admin-media", "list", input] as const, detail: (id: string) => ["admin-media", "detail", id] as const, consent: (mediaId: string) => ["admin-media", "consent", mediaId] as const };
// Session-private data: clear these keys on sign-out or user changes. No SSR fetching before the staff gate.
export const adminMediaQuery = (input: MediaListInput = {}) => queryOptions({ queryKey: mediaKeys.list(input), queryFn: () => listAdminMedia({ data: input }), staleTime: 0, gcTime: 0 });
export const adminMediaDetailQuery = (id: string) => queryOptions({ queryKey: mediaKeys.detail(id), queryFn: () => getAdminMedia({ data: { id } }), staleTime: 0, gcTime: 0 });
export const adminMediaConsentQuery = (id: string) => queryOptions({ queryKey: mediaKeys.consent(id), queryFn: () => getMediaConsent({ data: { id } }), staleTime: 0, gcTime: 0 });
