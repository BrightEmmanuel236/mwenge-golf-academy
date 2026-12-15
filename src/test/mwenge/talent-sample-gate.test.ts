import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublishedTalents, getPublicTalentBySlug, listSampleContent } from "@/lib/content";
import { talents } from "@/lib/content/fixtures";
import type { TalentProfile } from "@/lib/content/consent";

const now = new Date("2026-12-15T00:00:00Z");
const approved: TalentProfile = {
  slug: "review-test",
  displayName: "Test K.",
  ageBand: "10 to 12",
  achievements: [],
  status: "approved",
  approvedBy: "Test lead",
  consent: {
    guardianName: "Test guardian",
    relationship: "Parent",
    signedOn: "2026-01-01",
    expiresOn: "2027-01-01",
    withdrawnOn: null,
    documentRef: "private/test",
    scope: {
      displayName: true,
      photo: false,
      story: false,
      achievements: false,
      searchIndexing: false,
    },
  },
};
const original = [...talents];
afterEach(() => {
  talents.splice(0, talents.length, ...original);
  vi.unstubAllEnvs();
});

describe("talent sample publication (PRD 7.7)", () => {
  it("blocks sample list and detail access in production while retaining real approved profiles", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_SHOW_SAMPLE_CONTENT", "false");
    talents.splice(0, talents.length, approved, {
      ...approved,
      slug: "sample-test",
      isSample: true,
    });
    expect((await getPublishedTalents(now)).map((t) => t.slug)).toEqual(["review-test"]);
    expect(await getPublicTalentBySlug("sample-test", now)).toBeNull();
    expect(listSampleContent()).toContain("talent:sample-test");
  });
  it("allows review samples only with the override and still requires valid consent", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_SHOW_SAMPLE_CONTENT", "true");
    talents.splice(
      0,
      talents.length,
      { ...approved, isSample: true },
      {
        ...approved,
        slug: "no-consent",
        isSample: true,
        consent: null,
      },
    );
    expect((await getPublishedTalents(now)).map((t) => t.slug)).toEqual(["review-test"]);
  });
});
