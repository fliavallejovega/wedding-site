import type { NextConfig } from "next";

const r2PublicBaseUrl = process.env.R2_PUBLIC_BASE_URL ?? "";

function parseHostname(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

const r2Hostname = parseHostname(r2PublicBaseUrl);

const nextConfig: NextConfig = {
  turbopack: {},
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts"],
  },
  images: {
    // Las llaves de R2 son UUID irrepetibles, así que la copia optimizada nunca
    // queda obsoleta: merece caché larga en el CDN.
    minimumCacheTTL: 31536000,
    // 512 da un escalón intermedio para las miniaturas de la rejilla del hub
    // (columnas de ~250 px a DPR 2); sin él Next salta de 384 a 640.
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384, 512],
    qualities: [65, 75, 90],
    remotePatterns: [
      ...(r2Hostname
        ? [
            {
              protocol: "https" as const,
              hostname: r2Hostname,
            },
          ]
        : []),
      {
        protocol: "https" as const,
        hostname: "*.r2.dev",
      },
      {
        protocol: "https" as const,
        hostname: "*.cloudflarestorage.com",
      },
    ],
  },
};

export default nextConfig;
