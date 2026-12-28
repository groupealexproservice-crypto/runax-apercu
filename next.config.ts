import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  { key: 'Origin-Agent-Cluster', value: '?1' },
  {
    key: 'Permissions-Policy',
    value:
      'camera=(), microphone=(), geolocation=(self), payment=(), usb=(), screen-wake-lock=(self), interest-cohort=()',
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Commit construit, écrit dans chaque page : scripts/verifier-mise-en-ligne.mjs y lit la version servie. Sans
  // RUNAX_COMMIT, Next.js tire un identifiant au hasard ; une valeur mal formée arrête la construction.
  generateBuildId() {
    const commit = process.env.RUNAX_COMMIT?.trim();
    if (!commit) return null;
    if (!/^[0-9a-f]{40}$/.test(commit)) {
      throw new Error('RUNAX_COMMIT attend le SHA complet du commit construit : 40 caractères, sans majuscule.');
    }
    return commit;
  },
  // Les fichiers SQL sont lus sur disque par le moteur de migrations, embarqué dans le serveur.
  outputFileTracingIncludes: {
    '*': ['./db/migrations/**/*'],
    // Police des images à partager, lue sur disque (lib/serveur/image-partage.tsx).
    '/challenges/[slug]/partage.png': ['./app/fonts/*.woff'],
  },
  reactStrictMode: true,
  // En développement, Next.js bloque les scripts demandés depuis 127.0.0.1 si l’hôte n’est pas autorisé.
  // Les pages qui appellent notFound() arrivent alors dans la coquille d’erreur et restent blanches,
  // alors qu’une adresse absente est déjà rendue. localhost n’est pas concerné. Sans effet en production.
  allowedDevOrigins: ['127.0.0.1'],
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [360, 480, 640, 828, 1080, 1280, 1600, 1920],
  },
  async headers() {
    const prive = [
      { key: 'Cache-Control', value: 'private, no-store' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ];
    // Un lien d'invitation est une clé : l'adresse n'est transmise à aucun autre site.
    const invitation = [...prive, { key: 'Referrer-Policy', value: 'no-referrer' }];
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
      { source: '/clubs/invitation/:path*', headers: invitation },
      { source: '/en/clubs/invitation/:path*', headers: invitation },
    ];
  },
};

export default nextConfig;
