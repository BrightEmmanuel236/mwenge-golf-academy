import { queryOptions } from "@tanstack/react-query";
import { getAdminMedia, getMediaConsent, listAdminMedia } from "@/lib/media.functions";
import type { MediaListInput } from "./schemas";
import type { StaffRole } from "@/lib/admin/auth";
export interface MediaQueryScope {
  userId: string;
  roles: readonly StaffRole[];
}
const identity = (scope: MediaQueryScope) => [scope.userId, [...scope.roles].sort()] as const;
export const mediaKeys = {
  all: ["admin-media"] as const,
  list: (scope: MediaQueryScope, input: MediaListInput) =>
    ["admin-media", ...identity(scope), "list", input] as const,
  detail: (scope: MediaQueryScope, id: string) =>
    ["admin-media", ...identity(scope), "detail", id] as const,
  consent: (scope: MediaQueryScope, mediaId: string) =>
    ["admin-media", ...identity(scope), "consent", mediaId] as const,
};
// Session-private data: clear these keys on sign-out or user changes. No SSR fetching before the staff gate.
export const adminMediaQuery = (scope: MediaQueryScope, input: MediaListInput = {}) =>
  queryOptions({
    queryKey: mediaKeys.list(scope, input),
    queryFn: () => listAdminMedia({ data: input }),
    staleTime: 0,
    gcTime: 0,
  });
export const adminMediaDetailQuery = (scope: MediaQueryScope, id: string) =>
  queryOptions({
    queryKey: mediaKeys.detail(scope, id),
    queryFn: () => getAdminMedia({ data: { id } }),
    staleTime: 0,
    gcTime: 0,
  });
export const adminMediaConsentQuery = (scope: MediaQueryScope, id: string) =>
  queryOptions({
    queryKey: mediaKeys.consent(scope, id),
    queryFn: () => getMediaConsent({ data: { id } }),
    staleTime: 0,
    gcTime: 0,
  });
