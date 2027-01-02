/**
 * Ce que répondent les adresses des clubs hors de leurs pages : l'API des sorties d'un club public (docs/api.md), sur un
 * vrai stockage JSON, les anciennes adresses (proxy.ts) et la discrétion d'un lien d'invitation (next.config.ts).
 */
import { rmSync } from 'node:fs';
import { getRedirectUrl } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AccesClub } from '@/lib/domain/clubs';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import nextConfig from '@/next.config';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { ecartsAvec, exempleDe } from './exemples-api';

// Avant tout import : la configuration ne se lit qu'une fois.
const { dossier } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const temporaire = mkdtempSync(join(tmpdir(), 'adresses-clubs-'));
  Object.assign(process.env, { RUNAX_DATA_DIR: temporaire, RUNAX_STOCKAGE: '' });
  return { dossier: temporaire };
});
vi.mock('server-only', () => ({}));

const { stockageDe } = await import('@/lib/serveur/depots');
const clubs = await import('@/lib/serveur/clubs');
const sorties = await import('@/lib/serveur/sorties-club');
const { GET } = await import('@/app/api/clubs/[slug]/evenements/route');
const { proxy } = await import('@/proxy');

vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
const JOUR = ajouterJoursIso(dateDuJour(new Date()), 10);
const demander = (slug: string) =>
  GET(new Request(`https://essai.example.test/api/clubs/${slug}/evenements`), { params: Promise.resolve({ slug }) });

async function clubAvecSortie(
  nom: string,
  acces: AccesClub,
): Promise<{ slug: string; annulee: string; prevue: string }> {
  const { id, slug } = await clubs.creerClub('ana', { nom, description: '', acces });
  const saisie = { lieu: 'LIEU SECRET', debutLe: JOUR, heure: '09:15', description: 'DETAIL SECRET' };
  const prevue = await sorties.proposerSortie('ana', id, { ...saisie, titre: 'Sortie prévue' });
  const annulee = await sorties.proposerSortie('ana', id, { ...saisie, titre: 'Sortie annulée', heure: '10:15' });
  await sorties.annulerSortie('ana', annulee);
  return { slug, annulee, prevue };
}

beforeAll(async () => {
  await insererUsagers(stockageDe(), usagerDeTest('ana'));
});
afterAll(() => {
  vi.useRealTimers();
  rmSync(dossier, { recursive: true, force: true });
});

describe('API : les sorties d’un club public', () => {
  it('donne le titre, le jour et l’annulation ; ni lieu, ni heure, ni nom', async () => {
    const { slug, annulee, prevue } = await clubAvecSortie('Club ouvert', 'public');
    const reponse = await demander(slug);
    expect(reponse.status).toBe(200);
    expect(reponse.headers.get('Cache-Control')).toBe('no-store');
    const texte = await reponse.text();
    expect(JSON.parse(texte)).toEqual({
      club: slug,
      fuseau: 'America/Montreal',
      evenements: [
        { id: prevue, titre: 'Sortie prévue', jour: JOUR, annule: false },
        { id: annulee, titre: 'Sortie annulée', jour: JOUR, annule: true },
      ],
    });
    for (const secret of ['SECRET', '09:15', '10:15', 'test-ana', 'ana@']) expect(texte).not.toContain(secret);
    expect(ecartsAvec(exempleDe('GET /api/clubs/[slug]/evenements'), JSON.parse(texte))).toEqual([]);
  });

  it('un club fermé répond comme un club qui n’existe pas', async () => {
    const inconnu = await demander('aucun-club');
    expect(inconnu.status).toBe(404);
    const corps = await inconnu.json();
    expect(corps).toEqual({ erreur: 'introuvable' });
    for (const acces of ['membres', 'prive'] as const) {
      const { slug } = await clubAvecSortie(`Club ${acces}`, acces);
      const reponse = await demander(slug);
      expect(reponse.status, acces).toBe(404);
      expect(await reponse.json()).toEqual(corps);
    }
  });
});

describe('adresses des clubs', () => {
  it('les anciennes mènent aux nouvelles, pour de bon, dans chaque langue', () => {
    const arrivee = (chemin: string) => {
      const reponse = proxy(new NextRequest(`https://essai.example.test${chemin}`));
      return { statut: reponse.status, vers: getRedirectUrl(reponse) };
    };
    for (const [ancienne, nouvelle] of [
      ['/communaute/clubs', '/clubs'],
      ['/communaute/clubs/abc?avis=x', '/clubs/abc?avis=x'],
      ['/en/communaute/clubs', '/en/clubs'],
      ['/en/communaute/clubs/abc', '/en/clubs/abc'],
      ['/fr/communaute/clubs/abc', '/clubs/abc'],
    ]) {
      expect(arrivee(ancienne as string)).toEqual({ statut: 308, vers: `https://essai.example.test${nouvelle}` });
    }
    // Sous la page d'un club, il n'y a jamais eu d'adresse.
    expect(arrivee('/communaute/clubs/abc/def')).toEqual({ statut: 404, vers: null });
  });

  it('un lien d’invitation n’est ni gardé en cache, ni indexé, ni transmis au site où l’on va ensuite', async () => {
    const entetes = (await nextConfig.headers?.()) ?? [];
    for (const source of ['/clubs/invitation/:path*', '/en/clubs/invitation/:path*']) {
      const regle = entetes.findIndex((r) => r.source === source);
      expect(Object.fromEntries(entetes[regle]?.headers.map(({ key, value }) => [key, value]) ?? [])).toEqual({
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'Referrer-Policy': 'no-referrer',
      });
      // La dernière règle qui convient l'emporte : celle de toutes les pages passe avant.
      expect(regle).toBeGreaterThan(entetes.findIndex((r) => r.source === '/:path*'));
    }
  });
});
