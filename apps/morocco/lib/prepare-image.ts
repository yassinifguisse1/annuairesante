import { PROFILE_IMAGE_MAX_BYTES, PROFILE_IMAGE_MIN_SIDE } from "./image-sniff.ts";

/** Longest side sent to the server: sharp on any screen, and quick to upload. */
export const PREPARED_IMAGE_MAX_SIDE = 2000;
const JPEG_QUALITY = 0.86;
const SERVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type ImagePlan = {
  /** Size of the file to send. */
  width: number;
  height: number;
  /** Size of the picture inside it, centered on white when smaller. */
  drawnWidth: number;
  drawnHeight: number;
};

/** How to redraw a picture so that the server accepts it, or null when it is fine as it is. */
export function planImage(source: {
  type: string;
  bytes: number;
  width: number;
  height: number;
}): ImagePlan | null {
  const { width, height } = source;
  const scale = Math.min(1, PREPARED_IMAGE_MAX_SIDE / Math.max(width, height));
  if (
    scale === 1 &&
    Math.min(width, height) >= PROFILE_IMAGE_MIN_SIDE &&
    source.bytes <= PROFILE_IMAGE_MAX_BYTES &&
    SERVER_TYPES.includes(source.type)
  ) {
    return null;
  }
  const drawnWidth = Math.max(1, Math.round(width * scale));
  const drawnHeight = Math.max(1, Math.round(height * scale));
  return {
    width: Math.max(drawnWidth, PROFILE_IMAGE_MIN_SIDE),
    height: Math.max(drawnHeight, PROFILE_IMAGE_MIN_SIDE),
    drawnWidth,
    drawnHeight,
  };
}

/**
 * Makes any picture the browser can open acceptable to the server, so people
 * never need to know about pixels, megabytes or formats. Returns null when the
 * browser cannot open the file. The server still checks the bytes it receives.
 */
export async function prepareImage(file: File): Promise<File | null> {
  let picture: ImageBitmap;
  try {
    // Applies the rotation stored by phone cameras.
    picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  try {
    const plan = planImage({
      type: file.type,
      bytes: file.size,
      width: picture.width,
      height: picture.height,
    });
    if (plan === null) return file;
    const canvas = document.createElement("canvas");
    canvas.width = plan.width;
    canvas.height = plan.height;
    const context = canvas.getContext("2d");
    if (context === null) return null;
    // JPEG has no transparency: without this, a transparent logo turns black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, plan.width, plan.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(
      picture,
      Math.round((plan.width - plan.drawnWidth) / 2),
      Math.round((plan.height - plan.drawnHeight) / 2),
      plan.drawnWidth,
      plan.drawnHeight,
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
    );
    if (blob === null) return null;
    return new File([blob], `${file.name.replace(/\.[^.]*$/, "")}.jpg`, { type: "image/jpeg" });
  } finally {
    picture.close();
  }
}
