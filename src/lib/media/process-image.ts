import { MAX_IMAGE_EDGE, MAX_SOURCE_BYTES, MAX_UPLOAD_BYTES } from "./schemas";
/** Call only in a browser upload event. Never during render or a loader. Originals never leave the device. */
export async function prepareMediaImage(file: File): Promise<Blob> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    !file.size ||
    file.size > MAX_SOURCE_BYTES
  )
    throw new Error("Choose a JPEG, PNG or WebP image up to 25 MB. Convert HEIC to JPEG first.");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 60_000_000)
      throw new Error("Image is too large to process safely.");
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image processing is not supported in this browser.");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Could not process image."))),
        "image/webp",
        0.85,
      ),
    );
    if (blob.type !== "image/webp" || blob.size > MAX_UPLOAD_BYTES)
      throw new Error("Processed image exceeds 5 MB or WebP is unsupported.");
    return blob;
  } finally {
    bitmap.close();
  }
}
