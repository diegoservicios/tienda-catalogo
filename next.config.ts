import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Importación CSV (máx. 2 MB) via server action
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  images: {
    // Fotos de Mercado Libre (Etapa 7) y Cloudinary (Etapa 5)
    remotePatterns: [
      { protocol: "https", hostname: "http2.mlstatic.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
  },
};

export default nextConfig;
