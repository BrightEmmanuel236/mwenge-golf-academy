# Google AI Studio Phase 1 review

Reviewed checkout: `ca667bd` (11 frontend files). This checkout already contains the supplied Phase 1 change; no fetch, pull, branch switch or deployment was performed.

## Findings

- The enquiry refactor retains the audience-specific payload: corporate organization, junior guardian declaration and numeric child age, optional preferred start, program slug and honeypot. It uses the same schema as the server and shared submission envelope. Existing saved/failed/preview form tests pass. No Supabase RPC contract mismatch was identified by code review (PRD W1, 9.3).
- The browser saving switch still controls preview behaviour; the server independently checks its saving switch before validation/throttling/RPC access. Success still requires a server-returned reference. Notification readiness is an operational prerequisite, not an additional browser check.
- The content gate now filters talent list and detail access before consent checks. New tests prove production exclusion, explicit review override and continued rejection without consent (PRD 7.7).
- Contact helpers are deterministic and the motion preference check runs in an effect. No SSR-specific branch was identified in initial contact rendering. This is code review, not proof of zero hydration mismatches.
- New contact-page tests verify a WhatsApp-only list and omission of whitespace-only contact fields (PRD 4.13). Helper tests cover null/empty input, HTTP(S) URL normalization, unsafe protocols, formatted phone numbers and social links.

## Remaining edge cases for Claude review

- `telHref` strips non-digits but retains any plus signs: `+` produces `tel:+`, and `++123` is accepted. It is not full telephone validation.
- `whatsappLink` accepts any HTTP(S) host, not just WhatsApp. If URL parsing fails it extracts digits from arbitrary text, so `javascript:alert(1)` becomes `https://wa.me/1`. It does not create an executable javascript link, but it can create an incorrect destination.
- Email and safeguarding email values are trimmed, not syntax-validated. A non-empty malformed value can still become a mailto link.
- `safeExternalUrl` allows embedded URL credentials because it checks the protocol only.
- `listSampleContent` is a diagnostic inventory, not a publication accessor: it intentionally reports sample talents even when publication is blocked.

These review findings were not changed: the requested implementation is test coverage, not new contact validation rules.

## Test isolation and checks

Three existing route-matching-only suites could not import font assets through the sandbox's symlinked dependency folder. They now mock the visual root with a minimal root route while keeping the real generated child route tree. They still assert the same page paths and parameters; they do not test root rendering, fonts or access control. No protected configuration, production code, migrations, credentials or environment switches changed.

The full test run passes: 297 tests in 24 files, including 18 new tests. Automatic post-change typechecking reports build OK. Production compilation is checked separately.

Not exercised: live Supabase RPC calls, real email delivery, browser hydration, or the Vercel deployment. Build output contains existing deprecation/configuration warnings; a successful build is not a warning-free build.
