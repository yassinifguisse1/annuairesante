type SiteOriginEnvironment = {
  readonly NEXT_PUBLIC_SITE_URL?: string | undefined;
  readonly PORT?: string | undefined;
  readonly VERCEL_ENV?: string | undefined;
  readonly VERCEL_PROJECT_PRODUCTION_URL?: string | undefined;
  readonly VERCEL_URL?: string | undefined;
};

const DEFAULT_LOCAL_PORT = "3000";

function configuredOrigin(value: string): string {
  return new URL(value).origin;
}

function vercelOrigin(host: string): string {
  const value = host.includes("://") ? host : `https://${host}`;
  return configuredOrigin(value);
}

function localPort(value: string | undefined): string {
  const port = Number(value);
  return Number.isSafeInteger(port) && port > 0 && port <= 65_535
    ? String(port)
    : DEFAULT_LOCAL_PORT;
}

export function resolveSiteOrigin(environment: SiteOriginEnvironment): string {
  const configured = environment.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configuredOrigin(configured);

  const vercelHost =
    environment.VERCEL_ENV === "production"
      ? environment.VERCEL_PROJECT_PRODUCTION_URL ?? environment.VERCEL_URL
      : environment.VERCEL_URL ?? environment.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercelHost?.trim()) return vercelOrigin(vercelHost.trim());

  return `http://localhost:${localPort(environment.PORT)}`;
}

export function getSiteOrigin(): string {
  return resolveSiteOrigin({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    PORT: process.env.PORT,
    VERCEL_ENV: process.env.VERCEL_ENV,
    VERCEL_PROJECT_PRODUCTION_URL:
      process.env.VERCEL_PROJECT_PRODUCTION_URL,
    VERCEL_URL: process.env.VERCEL_URL,
  });
}
