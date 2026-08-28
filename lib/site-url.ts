/**
 * Canonical public URL for links in emails, WhatsApp, auth redirects, etc.
 * Always uses the custom domain — never *.vercel.app deploy URLs.
 */
const CANONICAL_SITE_URL = "https://bleiydavo.com";

function isLocalDevUrl(url: string): boolean {
  return /localhost|127\.0\.0\.1/.test(url);
}

function isVercelDeployUrl(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith(".vercel.app");
  } catch {
    return false;
  }
}

export function getSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");

  if (fromEnv && !isLocalDevUrl(fromEnv) && !isVercelDeployUrl(fromEnv)) {
    return fromEnv;
  }

  if (process.env.VERCEL_ENV || process.env.NODE_ENV === "production") {
    return CANONICAL_SITE_URL;
  }

  return fromEnv || "http://localhost:3000";
}
