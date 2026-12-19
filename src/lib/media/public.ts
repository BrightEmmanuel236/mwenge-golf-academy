import type { PublishedMedia } from "./schemas";
import type { GalleryItem } from "@/lib/content/types";
export const publicMediaSrc = (id: string) => `/api/media/${encodeURIComponent(id)}`;
/** The SQL gate already approved these gallery rows. Never serialize their consent documents to the browser. */
export function toPublishedGalleryItem(row: PublishedMedia): GalleryItem {
  if (row.category !== "gallery" || row.source !== "academy")
    throw new Error("Gallery requires authentic academy media.");
  return {
    id: row.id,
    album: "Academy gallery",
    media: {
      src: publicMediaSrc(row.id),
      alt: row.alt_text,
      source: "academy",
      caption: row.caption,
      credit: row.credit,
      focal: { x: row.focal_x, y: row.focal_y },
      width: row.width,
      height: row.height,
    },
  };
}
