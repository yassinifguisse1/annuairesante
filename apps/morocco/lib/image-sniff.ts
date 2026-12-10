/**
 * Reads the real type and pixel size of an uploaded profile image from its
 * bytes, without decoding it. The declared upload type is never trusted:
 * only JPEG, PNG and WebP signatures are recognized, so SVG and anything else
 * is rejected. Pure and dependency-free (Convex runtime, node tests).
 */

export type ProfileImageType = "image/jpeg" | "image/png" | "image/webp";

export const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
/** Longest side accepted, in pixels. Larger files are almost always unresized camera originals. */
export const PROFILE_IMAGE_MAX_SIDE = 6000;
/** Total pixels accepted (guards against decompression bombs with a long thin shape). */
export const PROFILE_IMAGE_MAX_PIXELS = 30_000_000;
/** Shortest side accepted, in pixels. */
export const PROFILE_IMAGE_MIN_SIDE = 64;

export type SniffedImage = { contentType: ProfileImageType; width: number; height: number };

export type ProfileImageRejection = "unsupported_type" | "too_large" | "dimensions";

function ascii(bytes: Uint8Array, offset: number, length: number) {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function uint16be(bytes: Uint8Array, offset: number) {
  return (bytes[offset]! << 8) | bytes[offset + 1]!;
}

function uint32be(bytes: Uint8Array, offset: number) {
  return ((bytes[offset]! << 24) >>> 0) + (bytes[offset + 1]! << 16) + (bytes[offset + 2]! << 8) + bytes[offset + 3]!;
}

function uint24le(bytes: Uint8Array, offset: number) {
  return bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16);
}

function sniffPng(bytes: Uint8Array): SniffedImage | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || signature.some((byte, index) => bytes[index] !== byte)) return null;
  if (ascii(bytes, 12, 4) !== "IHDR") return null;
  return { contentType: "image/png", width: uint32be(bytes, 16), height: uint32be(bytes, 20) };
}

function sniffJpeg(bytes: Uint8Array): SniffedImage | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1]!;
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // Standalone markers carry no length.
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    const length = uint16be(bytes, offset + 2);
    if (length < 2) return null;
    const isStartOfFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isStartOfFrame) {
      return { contentType: "image/jpeg", height: uint16be(bytes, offset + 5), width: uint16be(bytes, offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

function sniffWebp(bytes: Uint8Array): SniffedImage | null {
  if (bytes.length < 30 || ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WEBP") return null;
  const chunk = ascii(bytes, 12, 4);
  if (chunk === "VP8X") {
    return { contentType: "image/webp", width: uint24le(bytes, 24) + 1, height: uint24le(bytes, 27) + 1 };
  }
  if (chunk === "VP8 ") {
    // Key frame start code 9D 01 2A, then 14-bit width and height.
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null;
    return {
      contentType: "image/webp",
      width: (bytes[26]! | (bytes[27]! << 8)) & 0x3fff,
      height: (bytes[28]! | (bytes[29]! << 8)) & 0x3fff,
    };
  }
  if (chunk === "VP8L") {
    if (bytes[20] !== 0x2f) return null;
    const bits = bytes[21]! | (bytes[22]! << 8) | (bytes[23]! << 16) | (bytes[24]! << 24);
    return { contentType: "image/webp", width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  return null;
}

/** The image's real type and size, or null when the bytes are not JPEG, PNG or WebP. */
export function sniffImage(bytes: Uint8Array): SniffedImage | null {
  return sniffPng(bytes) ?? sniffJpeg(bytes) ?? sniffWebp(bytes);
}

/** Checks an upload's size and bytes against the profile image rules. */
export function checkProfileImage(
  bytes: Uint8Array,
  byteSize: number,
): { ok: true; image: SniffedImage } | { ok: false; reason: ProfileImageRejection } {
  if (byteSize > PROFILE_IMAGE_MAX_BYTES) return { ok: false, reason: "too_large" };
  const image = sniffImage(bytes);
  if (image === null) return { ok: false, reason: "unsupported_type" };
  const { width, height } = image;
  if (
    width < PROFILE_IMAGE_MIN_SIDE || height < PROFILE_IMAGE_MIN_SIDE
    || width > PROFILE_IMAGE_MAX_SIDE || height > PROFILE_IMAGE_MAX_SIDE
    || width * height > PROFILE_IMAGE_MAX_PIXELS
  ) {
    return { ok: false, reason: "dimensions" };
  }
  return { ok: true, image };
}

/** Initials for the placeholder shown when a listing has no image ("Dr Amina El Idrissi" → "AE"). */
export function listingInitials(name: string) {
  const words = name
    .replace(/^(?:(?:dr|docteur|doctor|pr|professeur|mme|mr|m)\.?\s+)+/iu, "")
    .split(/[\s\-–—'’.]+/u)
    .filter((word) => /\p{L}|\p{N}/u.test(word));
  const letters = words.slice(0, 2).map((word) => [...word.replace(/[^\p{L}\p{N}]/gu, "")][0] ?? "");
  return letters.join("").toLocaleUpperCase() || "?";
}
