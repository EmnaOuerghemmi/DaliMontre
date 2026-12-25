import type { NextConfig } from 'next';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const config: NextConfig = {
  // Les tests de bout en bout compilent à part : la version de production n'est jamais écrasée.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  poweredByHeader: false,
  // La racine du dépôt a son propre package.json (outils Neon) : sans ceci, Next.js la prendrait pour celle du site.
  // Vercel part, lui, de la racine du dépôt et fixe ces chemins lui-même.
  ...(!process.env.VERCEL && { turbopack: { root: __dirname }, outputFileTracingRoot: __dirname }),
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      // Photos du catalogue de démonstration.
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
  // Le navigateur ne parle qu'au site : les cookies de session restent internes, quel que soit l'hébergement de l'API.
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${API_URL}/api/v1/:path*` },
      { source: '/uploads/:path*', destination: `${API_URL}/uploads/:path*` },
    ];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default config;
