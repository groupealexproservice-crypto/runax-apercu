import type { APIRoute } from 'astro';
import { flags } from '@/config/flags';

/** Aperçu : tout est fermé aux robots tant que la publication n'est pas validée par écrit. */
export const GET: APIRoute = ({ site }) => {
  const corps = flags.indexable
    ? `User-agent: *\nAllow: /\nDisallow: /design\n\nSitemap: ${new URL('sitemap-index.xml', site).href}\n`
    : 'User-agent: *\nDisallow: /\n';
  return new Response(corps, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
