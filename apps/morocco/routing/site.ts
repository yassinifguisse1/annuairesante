export function getSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");

  return configured && configured.length > 0
    ? configured
    : "http://localhost:3003";
}
