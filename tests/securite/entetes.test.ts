/**
 * En-têtes HTTP de sécurité : configuration Next.js, proxy (CSP, cache privé) et pages de l'équipe.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import nextConfig from '@/next.config';

vi.mock('@/lib/config', () => ({
  config: { langues: ['fr'], siteUrl: 'https://runax.example.test' },
}));

const { proxy } = await import('@/proxy');

const SITE = 'https://runax.example.test';

async function entetesGlobaux(): Promise<Record<string, string>> {
  const regles = (await nextConfig.headers?.()) ?? [];
  const globale = regles.find((r) => r.source === '/:path*');
  return Object.fromEntries(globale?.headers.map(({ key, value }) => [key, value]) ?? []);
}

describe('en-têtes de sécurité', () => {
  it('pose HSTS, anti-cadrage, nosniff, politiques d’origine et permissions restreintes sur tout le site', async () => {
    expect(await entetesGlobaux()).toMatchObject({
      'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'DENY',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Permitted-Cross-Domain-Policies': 'none',
      'Origin-Agent-Cluster': '?1',
    });
    const permissions = (await entetesGlobaux())['Permissions-Policy'] ?? '';
    expect(permissions).toContain('camera=()');
    expect(permissions).toContain('microphone=()');
    expect(permissions).toContain('payment=()');
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it('l’API, Mon espace, l’administration et le compte ne se mettent pas en cache et ne s’indexent pas', async () => {
    const regles = (await nextConfig.headers?.()) ?? [];
    for (const source of [
      '/api/:path*',
      '/mon-espace/:path*',
      '/administration/:path*',
      '/compte/:path*',
      '/en/mon-espace/:path*',
      '/en/administration/:path*',
      '/en/compte/:path*',
    ]) {
      const regle = regles.find((r) => r.source === source);
      const valeurs = Object.fromEntries(regle?.headers.map(({ key, value }) => [key, value]) ?? []);
      expect(valeurs['Cache-Control'], source).toMatch(/no-store/);
      expect(valeurs['X-Robots-Tag'], source).toBe('noindex, nofollow');
    }
  });

  it('le proxy pose une CSP à nonce, refuse le cadrage et isole les ressources', () => {
    const reponse = proxy(new NextRequest(`${SITE}/`));
    const csp = reponse.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toMatch(/nonce-[A-Za-z0-9+/=]+/);
    expect(csp).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-eval'/);
    expect(reponse.headers.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
  });

  it('un espace privé reçoit Cache-Control et X-Robots-Tag dès le proxy', () => {
    for (const chemin of ['/mon-espace', '/administration/comptes', '/compte/connexion', '/en/mon-espace']) {
      const reponse = proxy(new NextRequest(`${SITE}${chemin}`));
      expect(reponse.headers.get('Cache-Control'), chemin).toBe('private, no-store');
      expect(reponse.headers.get('X-Robots-Tag'), chemin).toBe('noindex, nofollow');
    }
  });
});

describe('pages de l’équipe', () => {
  it('chaque page d’administration refuse un compte ordinaire', () => {
    const pages = readdirSync(path.join(process.cwd(), 'app/administration'), { recursive: true, encoding: 'utf8' })
      .filter((chemin) => chemin.endsWith('page.tsx'))
      .map((chemin) => `app/administration/${chemin}`);
    expect(pages.length).toBeGreaterThan(15);
    for (const page of pages) {
      const source = readFileSync(path.join(process.cwd(), page), 'utf8');
      expect(source, page).toMatch(/usagerCourant\(\)/);
      expect(source, page).toMatch(/estAdmin\) notFound\(\)/);
    }
  });
});
