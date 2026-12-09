const MAXIMUM_FILE_NAME_LENGTH = 180;
const FALLBACK_FILE_NAME = "evidence";

function asciiFallback(value: string) {
  const ascii = value
    .normalize("NFKD")
    .replaceAll(/[^\x20-\x7e]/g, "")
    .replaceAll(/["\\]/g, "")
    .trim();
  const extension = /\.[A-Za-z0-9]{1,8}$/.exec(ascii)?.[0] ?? "";
  const stem = ascii.slice(0, ascii.length - extension.length).replace(/^[.\s]+$/, "");
  return (stem || FALLBACK_FILE_NAME) + extension;
}

function encodeRfc5987(value: string) {
  return encodeURIComponent(value).replaceAll(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/**
 * Builds an `attachment` Content-Disposition header that is valid for any
 * file name. HTTP header values must be Latin-1, so non-ASCII names (Arabic,
 * accented French, emoji) get an ASCII `filename` fallback plus an RFC 6266
 * `filename*` parameter carrying the UTF-8 name.
 */
export function attachmentContentDisposition(fileName: string) {
  const cleaned = Array.from(fileName.replaceAll(/[\u0000-\u001f\u007f"\\]/g, "").trim())
    .slice(0, MAXIMUM_FILE_NAME_LENGTH)
    .join("");
  const name = cleaned || FALLBACK_FILE_NAME;
  const fallback = asciiFallback(name);
  if (fallback === name) return `attachment; filename="${name}"`;
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeRfc5987(name)}`;
}
