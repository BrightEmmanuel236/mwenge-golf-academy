import { MAX_IMAGE_EDGE, MAX_UPLOAD_BYTES } from "./schemas";

const ascii = (b: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...b.subarray(start, start + length));
/** Lossless container sanitization. Only decoded pixel/alpha chunks survive; no EXIF, XMP, ICC, trailing bytes or animation. */
export function sanitizeWebp(input: Uint8Array): {
  bytes: Uint8Array;
  width: number;
  height: number;
} {
  if (
    input.length < 20 ||
    input.length > MAX_UPLOAD_BYTES ||
    ascii(input, 0, 4) !== "RIFF" ||
    ascii(input, 8, 4) !== "WEBP"
  )
    throw new Error("Invalid WebP image.");
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  if (view.getUint32(4, true) + 8 !== input.length) throw new Error("Invalid WebP length.");
  let at = 12,
    width = 0,
    height = 0,
    imageCount = 0;
  const chunks: Uint8Array[] = [];
  while (at < input.length) {
    if (at + 8 > input.length) throw new Error("Truncated WebP chunk.");
    const kind = ascii(input, at, 4),
      size = view.getUint32(at + 4, true);
    const end = at + 8 + size + (size & 1),
      payload = at + 8;
    if (end > input.length) throw new Error("Truncated WebP payload.");
    if (kind === "ANIM" || kind === "ANMF") throw new Error("Animated images are not supported.");
    if (kind === "VP8X") {
      if (size !== 10 || input[payload]! & 2) throw new Error("Invalid or animated WebP.");
      // Strip metadata flags; keep only alpha. Canvas dimensions are verified against the pixel chunk below.
      const chunk = input.slice(at, end);
      chunk[8] = chunk[8]! & 0x10;
      chunks.push(chunk);
    } else if (kind === "VP8 ") {
      if (size < 10 || input[payload]! & 1 || ascii(input, payload + 3, 3) !== "\x9d\x01\x2a")
        throw new Error("Invalid VP8 frame.");
      width = view.getUint16(payload + 6, true) & 0x3fff;
      height = view.getUint16(payload + 8, true) & 0x3fff;
      imageCount++;
      chunks.push(input.slice(at, end));
    } else if (kind === "VP8L") {
      if (size < 5 || input[payload] !== 0x2f) throw new Error("Invalid VP8L frame.");
      const bits = view.getUint32(payload + 1, true);
      if (bits >>> 29 !== 0) throw new Error("Invalid VP8L version.");
      width = (bits & 0x3fff) + 1;
      height = ((bits >>> 14) & 0x3fff) + 1;
      imageCount++;
      chunks.push(input.slice(at, end));
    } else if (kind === "ALPH") chunks.push(input.slice(at, end));
    // Every other chunk (including EXIF/XMP/ICCP and unknown extensions) is discarded.
    at = end;
  }
  if (
    imageCount !== 1 ||
    width < 1 ||
    height < 1 ||
    width > MAX_IMAGE_EDGE ||
    height > MAX_IMAGE_EDGE
  )
    throw new Error("Image must be no larger than 3000 pixels on either edge.");
  const extended = chunks.filter((c) => ascii(c, 0, 4) === "VP8X");
  if (extended.length > 1) throw new Error("Duplicate extended header.");
  for (const c of extended) {
    const w = 1 + (c[12]! | (c[13]! << 8) | (c[14]! << 16));
    const h = 1 + (c[15]! | (c[16]! << 8) | (c[17]! << 16));
    if (w !== width || h !== height) throw new Error("Mismatched WebP canvas dimensions.");
  }
  const length = 12 + chunks.reduce((sum, c) => sum + c.length, 0);
  const bytes = new Uint8Array(length);
  bytes.set(input.subarray(0, 12));
  new DataView(bytes.buffer).setUint32(4, length - 8, true);
  let offset = 12;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return { bytes, width, height };
}
