import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value:
      'camera=(), microphone=(), geolocation=(self), payment=(), usb=(), screen-wake-lock=(self), interest-cohort=()',
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Les fichiers SQL sont lus sur disque par le moteur de migrations, embarqué dans le serveur.
  outputFileTracingIncludes: {
    '*': ['./db/migrations/**/*'],
    // Police des images à partager, lue sur disque (lib/serveur/image-partage.tsx).
    '/challenges/[slug]/partage.png': ['./app/fonts/*.woff'],
  },
  reactStrictMode: true,
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [360, 480, 640, 828, 1080, 1280, 1600, 1920],
  },
  async headers() {
    const prive = [
      { key: 'Cache-Control', value: 'private, no-store' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ];
    const api = [
      { key: 'Cache-Control', value: 'no-store' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ];
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/api/:path*', headers: api },
      { source: '/mon-espace/:path*', headers: prive },
      { source: '/administration/:path*', headers: prive },
      { source: '/compte/:path*', headers: prive },
      { source: '/en/mon-espace/:path*', headers: prive },
      { source: '/en/administration/:path*', headers: prive },
      { source: '/en/compte/:path*', headers: prive },
    ];
  },
};

export default nextConfig;
