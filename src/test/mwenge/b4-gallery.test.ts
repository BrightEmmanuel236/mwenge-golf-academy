import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  result: { ok: true, data: [] } as { ok: true; data: unknown[] } | { ok: false; message: string },
}));
vi.mock("@/lib/media.functions", () => ({
  getPublishedMediaList: vi.fn(async () => state.result),
}));
import { getGalleryItems } from "@/lib/content";
import { getPublishedMediaList } from "@/lib/media.functions";
beforeEach(() => {
  state.result = { ok: true, data: [] };
  vi.clearAllMocks();
});
it("loads gallery images only through the consent-filtered public contract", async () => {
  state.result = {
    ok: true,
    data: [
      {
        id: "approved-image",
        title: "Training",
        alt_text: "Golf practice",
        caption: "Practice session",
        credit: "Academy",
        source: "academy",
        category: "gallery",
        focal_x: 30,
        focal_y: 60,
        width: 1200,
        height: 800,
      },
    ],
  };
  const rows = await getGalleryItems();
  expect(getPublishedMediaList).toHaveBeenCalledWith({ data: { category: "gallery" } });
  expect(rows).toHaveLength(1);
  expect(rows[0]?.media.src).toBe("/api/media/approved-image");
  expect(rows[0]).not.toHaveProperty("consent");
  expect(rows[0]?.media.focal).toEqual({ x: 30, y: 60 });
});
it("preserves the honest empty state when approved media is unavailable", async () => {
  state.result = { ok: false, message: "Unavailable" };
  expect(await getGalleryItems()).toEqual([]);
});
