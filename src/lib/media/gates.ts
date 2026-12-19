import type { MediaAsset, MediaConsent } from "./schemas";
import type { StaffRole } from "@/lib/admin/auth";
import { isAuthenticAcademyMedia } from "@/lib/content/media";

/** UI explanations only: the database independently enforces every gate (PRD §§7.6–7.7). */
export function canClearMedia(roles: readonly StaffRole[], aal: string): boolean {
  return aal === "aal2" && (roles.includes("super_admin") || roles.includes("safeguarding_lead"));
}
export function validPhotoConsent(c: MediaConsent | null, now: Date): boolean {
  const today = now.toISOString().slice(0, 10);
  return (
    !!c &&
    c.document_ready &&
    c.photo_scope &&
    !!c.verified_by &&
    !!c.verified_at &&
    !c.withdrawn_at &&
    c.signed_on <= today &&
    c.expires_on > today
  );
}
export function canPublishMedia(m: MediaAsset, c: MediaConsent | null, now: Date): boolean {
  if (
    !m.upload_ready ||
    m.status === "archived" ||
    m.consent_status !== "verified" ||
    m.source === "placeholder"
  )
    return false;
  if (m.source === "licensed" && (!m.credit.trim() || !m.license_ref.trim())) return false;
  if (
    ["gallery", "events", "impact", "news"].includes(m.category) &&
    !isAuthenticAcademyMedia({
      src: null,
      alt: m.alt_text,
      source: m.source as "academy" | "licensed" | "placeholder",
    })
  )
    return false;
  return (
    !m.is_minor ||
    (!!m.safeguarding_approved && !!m.approved_by && !!m.approved_at && validPhotoConsent(c, now))
  );
}
