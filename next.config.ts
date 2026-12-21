import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // exceljs se carga tal cual en el servidor (su dependencia unzipper pide un paquete opcional de AWS que no usamos)
  serverExternalPackages: ["exceljs"],
  // Cabeceras de seguridad para todas las páginas (HTTPS obligatorio ya lo pone Vercel con HSTS)
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
      // El panel y la cuenta nunca se guardan en cachés compartidas
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }, { key: "X-Robots-Tag", value: "noindex" }] },
      { source: "/cuenta/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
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
