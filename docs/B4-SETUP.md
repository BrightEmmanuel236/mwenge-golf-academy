# B4 Media Library backend and Phase 3 contract

## Scope and baseline

Implements PRD §§7.3–7.7, 8.2, 9.2 and AC-S3–AC-S6. Google AI Studio still builds the Phase 3 admin media-browser screens. Existing staff sign-in, MFA, public-form switches and donation behaviour are unchanged.

The applied migration files are:

- `supabase/migrations/20261217032930_731767d8-3dbf-4280-8209-84f784ed12b4.sql`: media, consent, validation, audit and initial Storage policies.
- `supabase/migrations/20261217033021_370121fb-2c2d-4851-b843-e8038df66b48.sql`: server-only public lookup, permission optimization and consent re-verification.
- `supabase/migrations/20261218043458_471572f0-e753-4132-8be1-ac5cce7580f4.sql`: deny direct object access and attribute server-confirmed uploads.
- `supabase/migrations/20261219173920_60bfdd07-c12c-488b-9ca3-cb71178dfc43.sql`: private consent-document revisions.
- `supabase/migrations/20261219174006_6a1c4fe5-7596-4db9-b05d-7d7a159cb559.sql`: revision-safe, server-only consent upload confirmation.

The migration tool regenerated `src/integrations/supabase/types.ts`; do not edit it manually. No additional packages were installed.

## Storage and privacy

Both buckets were created through the Storage API and are **private**:

| Bucket              | MIME              | Maximum stored file |
| ------------------- | ----------------- | ------------------- |
| `media-originals`   | `image/webp`      | 5 MiB               |
| `consent-documents` | `application/pdf` | 5 MiB               |

Deliberate safer variation from the PRD's draft storage proposal: no public bucket and no raw original containing EXIF is uploaded. Browser processing accepts JPEG/PNG/WebP up to 25 MiB, orients and resizes to at most 3000 pixels on the longest edge, then encodes a fresh WebP. HEIC must first be converted to JPEG; there is no HEIC decoder dependency. The server independently strips EXIF, XMP, ICC and unknown WebP chunks, rejects animation, inconsistent headers, excess size and dimensions, and stores only pixel/alpha chunks. It never trusts a client claim that EXIF was removed.

Names are random UUIDs, not the original filename. A restrictive Storage policy denies all direct object operations by anon and authenticated users on these buckets, including minting long-lived links. Staff receive only server-minted 60-second preview links after their own session's RLS lookup succeeds. These links are bearer links: keep them in the staff screen, never put them in public content, logs or persistent storage. Previously issued links can remain usable until their 60-second expiry; downloaded bytes cannot be recalled.

Public image delivery is `GET /api/media/$id`. It calls only the server-only, bounded `published_media` SQL projection, checks live consent both before and after fetching pixels, returns 404 for missing/unapproved/expired/withdrawn media and sends `Cache-Control: private, no-store`. It never redirects to a public or signed Storage URL. All public metadata passes through the same SQL gate and contains no private path, guardian, document or approver details.

## Permissions and publication

`media_assets` is readable/manageable by Super Administrator, Academy Administrator, Content Manager and Safeguarding Lead **only at aal2**. Table access by anon is revoked. Every upload starts as an unconfirmed private draft; only the server can attest file storage. Image identity, path and dimensions are immutable; replacement means uploading a new media asset.

Only the Safeguarding Lead or Super Administrator can manage `media_consents`, verify its document and clear minor-media safeguarding. This is deliberately stricter than the PRD matrix's optional Academy Administrator consent-creation permission. Content Managers can publish non-minor media, never minors. The database rejects ordinary staff changing a minor flag to non-minor or setting approval stamps. Lead approval stamps are generated in the database.

Publishing requires a confirmed file, `consent_status='verified'` and a non-placeholder source. Licensed images require credit and licence reference and cannot be published in gallery/events/impact/news categories. Minor media additionally needs a linked uploaded consent with photo scope, verification, a signed date no later than today, expiry after today, no withdrawal and stamped safeguarding approval. Dates are interpreted as UTC calendar dates; expiry is exclusive from midnight on that date.

Editing descriptive metadata on minor media clears clearance and returns it to draft. Changing consent terms, uploading a replacement PDF or withdrawing consent immediately returns linked minor media to draft and clears safeguarding approval. Expiry is checked on every public read even if a persisted status still says published. A renewed PDF uses a new private revision path and requires fresh verification and approval. Concurrent upload confirmation is scoped to the exact reserved revision.

Archive is the supported soft-removal action; it immediately stops public delivery while keeping private data for recovery/review. There is no staff hard-delete or automatic retention purge in B4; the client's retention schedule is still undefined. Audit triggers cover create, metadata, status, clearance, consent-term and upload-confirmation changes; minor descriptive and consent values are redacted. No email is sent by B4.

## Exact TypeScript contract for Google AI Studio

### Shared types and validation

From `@/lib/media/schemas`:

- `MediaAsset`, `MediaConsent`: aliases of the generated database Row types.
- `PublishedMedia`: alias of the server-only publication RPC's safe return row.
- `MediaMetadata`, `MediaListInput`, `MediaResult<T>` (`{ok:true,data:T}` or `{ok:false,message:string}`).
- `mediaMetadataSchema`, `mediaEditSchema`, `mediaActionSchema`, `mediaListSchema`, `mediaIdSchema`, `consentMetadataSchema`, `consentActionSchema`, `publishedMediaListSchema`.
- `mediaCategories`: general, gallery, events, impact, programs, news, team, equipment.
- `MEDIA_BUCKET`, `CONSENT_BUCKET`, `MAX_SOURCE_BYTES`, `MAX_UPLOAD_BYTES`, `MAX_IMAGE_EDGE`, `PREVIEW_SECONDS`.

Metadata keys match the database: `title`, `alt_text`, `caption`, `credit`, `source`, `license_ref`, `focal_x`, `focal_y`, `tags`, `category`, `is_minor`. Required: title and alt text. `is_minor` defaults to true. Do not accept browser-supplied approval, path, dimensions or upload-ready fields.

From `@/lib/media/gates`: `canClearMedia(roles, aal)`, `validPhotoConsent(consent, now)`, `canPublishMedia(asset, consent, now)`. These explain the UI only; they never replace database enforcement. A Content Manager must not fetch consent details merely to compute a gate.

### Server functions

Import **statically** from `@/lib/media.functions`. Use `useServerFn` in actions, or the hooks below. Never fetch a generated server-function URL and never import a `.server.ts` module into UI code. The scoped middleware attaches the existing session bearer token and the server independently verifies it; never put a token in function data.

| Function                | `data`                                                           | Successful `data` result                                               |
| ----------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `listAdminMedia`        | `{page?,category?,status?,source?,consent_status?,tag?,search?}` | `{rows: MediaAsset[],total:number}`; 25/page, zero-based               |
| `getAdminMedia`         | `{id: mediaId}`                                                  | `MediaAsset`                                                           |
| `uploadMedia`           | `FormData` described below                                       | confirmed private `MediaAsset`                                         |
| `saveMediaMetadata`     | `{id,metadata:MediaMetadata}`                                    | `MediaAsset`                                                           |
| `changeMediaStatus`     | `{id,action}`                                                    | `MediaAsset`                                                           |
| `getMediaPreview`       | `{id: mediaId}`                                                  | `{url,expiresIn:60}`                                                   |
| `getMediaConsent`       | `{id: mediaId}`                                                  | `MediaConsent                                                          | null`, restricted by RLS |
| `uploadMediaConsent`    | `FormData` described below                                       | confirmed private `MediaConsent`; creates or revises the linked record |
| `changeMediaConsent`    | `{id: consentId,action:'verify'                                  | 'withdraw'}`                                                           | `MediaConsent`           |
| `getConsentDocument`    | `{id: consentId}`                                                | `{url,expiresIn:60}`, forced PDF download                              |
| `getPublishedMediaList` | `{category?,page?}`                                              | `PublishedMedia[]`, 25/page; public-safe                               |

`changeMediaStatus` actions: `publish`, `unpublish`, `archive`, `approve`, `revoke`, `verify-non-minor`. For minors: upload image → upload signed consent → verify consent → approve media → publish. Revoke clears approval and publication. Non-minors: upload → verify-non-minor → publish. The database remains the authority, including when UI controls are bypassed.

For image upload, call `prepareMediaImage(file)` from `@/lib/media/process-image` **inside an upload event**, then set FormData `file` to the processed Blob and `metadata` to the JSON string of `MediaMetadata`. Do not upload directly through `supabase.storage`. The original stays on the device.

Consent upload uses FormData `file` (signed PDF) and `metadata` JSON: `{media_id,guardian_name,relationship,signed_on,expires_on,photo_scope}`. Dates use `YYYY-MM-DD`. A document upload alone does not verify consent. The same function retries or replaces the document with a new random revision; it never overwrites a verified file in place.

All functions can throw for invalid input, missing sign-in or transport failure. A resolved mutation may still return `ok:false`; **never show success merely because a promise resolved**. A failed media upload can leave an incomplete private draft; display it as incomplete and offer archive/retry-as-new. A failed consent upload leaves a pending record that can be retried with the same upload function.

### Query factories and hooks

From `@/lib/media/queries`:

- `MediaQueryScope = {userId:string, roles:readonly StaffRole[]}`; derive from the actual signed-in staff session and current role snapshot, never from URL data.
- `adminMediaQuery(scope, filters={})`, `adminMediaDetailQuery(scope, mediaId)`, `adminMediaConsentQuery(scope, mediaId)`.
- `mediaKeys.all` and scoped `list`, `detail`, `consent` keys. Keys include identity and roles; `staleTime=0`, `gcTime=0`.

Use only under the existing ready/aal2 staff gate, never in a public loader. Clear `mediaKeys.all` on sign-out or account change. Do not persist this Query cache.

From `@/lib/media/hooks`: `useMediaActions()` returns typed mutations `upload`, `uploadConsent`, `saveMetadata`, `changeStatus`, `changeConsent`, and on-demand functions `preview`, `consentDocument`. Mutations refresh admin media and gallery queries, including after a returned failure so an incomplete draft becomes visible. Preview links are not cached; discard after expiry.

`@/lib/media/public` exports `publicMediaSrc(id)` and `toPublishedGalleryItem(row)`. The existing gallery content layer now reads approved gallery images through `getPublishedMediaList` and preserves the empty state when none are available. Do not expose private record data to public pages. The current gallery displays the first bounded page; additional public pagination can use the public list function.

## Settings, verification and remaining integration checks

No new secrets or manual bucket steps are required. The existing host bindings `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` must remain available to the app's server; the service key must never reach the browser. Keep `VITE_FORMS_MODE` and `FORMS_SAVING_ENABLED` unset/off. Their values were not changed.

Tests include consent/gate/sanitizer checks, safe DTO and upload-confirmation unit tests, public-delivery checks and isolated real PostgreSQL role/RLS/trigger/Storage-policy assertions in `supabase/tests/b4_access.test.sql`. Run the isolated database suite using `nix shell nixpkgs#postgresql -c bash scripts/test-b4-db.sh` (root sandbox with runuser). It creates and destroys only its own Unix-socket scratch database, never a live Supabase project.

The existing `scripts/check-rls-staging.mjs` is B1-scoped and needs a separate staging project's public credentials; none were supplied for B4. No real staff password/TOTP session was used for an upload smoke test. After AI Studio wires Phase 3, verify a real staff upload → consent verification → approval → public image → withdrawal, plus denied attempts from Content Manager and aal1 sessions. Vercel production deployment has not been exercised here.

Six pre-existing security-linter findings remain outside B4: no-policy internal reference/throttle tables (intentional server-only access), executable legacy `rls_auto_enable`/`staff_directory` functions and disabled leaked-password protection. B4's migration introduced no remaining security-linter findings. Do not enable live public forms as part of this phase.
