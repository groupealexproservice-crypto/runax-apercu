/**
 * API de lecture des challenges collectifs, appelée comme un client l'appellerait, sur un vrai stockage JSON : ce que
 * chacun peut lire, ce qui n'en sort jamais (un nom, un titre de sortie, un brouillon, un total de moins de cinq
 * personnes), et la participation, réservée à la personne connectée.
 */
import { rmSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { REGLES_PAR_DEFAUT, SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import { SAISIE } from '../partages/campagnes-serveur';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { ecartsAvec, exempleDe } from './exemples-api';

// Avant tout import : la configuration ne se lit qu'une fois.
const { dossier, etat } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const temporaire = mkdtempSync(join(tmpdir(), 'api-challenges-'));
  Object.assign(process.env, {
    RUNAX_DATA_DIR: temporaire,
    RUNAX_STOCKAGE: '',
    RUNAX_LANGUES: 'fr,en',
    NEXT_PUBLIC_SITE_URL: 'https://essai.example.test',
  });
  return { dossier: temporaire, etat: { usager: null as { id: string; estAdmin: boolean } | null } };
});
vi.mock('server-only', () => ({}));
vi.mock('@/lib/serveur/vue', () => ({ usagerCourant: async () => etat.usager }));

const { stockageDe } = await import('@/lib/serveur/depots');
const campagnes = await import('@/lib/serveur/campagnes');
const { creerSortie } = await import('@/lib/serveur/journal');
const { ficheApi } = await import('@/lib/serveur/api-challenges');
const liste = await import('@/app/api/challenges/route');
const fiche = await import('@/app/api/challenges/[slug]/route');
const progression = await import('@/app/api/challenges/[slug]/progression/route');
const moi = await import('@/app/api/challenges/[slug]/moi/route');

vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
const AUJOURDHUI = dateDuJour(new Date());
const EQUIPE = { usagerId: 'equipe', estAdmin: true };
const MEMBRES = Array.from({ length: SEUIL_PUBLIC }, (_, i) => `membre-${i + 1}`);
const params = (slug: string) => ({ params: Promise.resolve({ slug }) });
const demande = (chemin: string) => new Request(`https://essai.example.test/api/challenges${chemin}`);

async function challenge(slug: string, publie: boolean): Promise<string> {
  const saisie = { ...SAISIE, slug, debut: ajouterJoursIso(AUJOURDHUI, -3), fin: ajouterJoursIso(AUJOURDHUI, 10) };
  const id = await campagnes.creerCampagne(EQUIPE, saisie);
  if (publie) await campagnes.publierCampagne(EQUIPE, id);
  return id;
}

beforeAll(async () => {
  await insererUsagers(stockageDe(), usagerDeTest('equipe'), ...MEMBRES.map((id) => usagerDeTest(id)));
  const ouvert = await challenge('ouvert', true);
  const petit = await challenge('petit', true);
  await challenge('brouillon', false);
  for (const id of MEMBRES) await campagnes.rejoindreCampagne(id, ouvert, 'fr');
  await campagnes.rejoindreCampagne('membre-1', petit, 'fr');
  const sortie = { type: 'facile', sport: 'course', terrain: null, deniveleM: null, notes: 'Note secrète' } as const;
  await creerSortie(
    'membre-1',
    { ...sortie, date: AUJOURDHUI, titre: 'Titre secret', distanceM: 5200, dureeS: 1560, ressenti: '', rpe: null },
    'saisie',
  );
});
afterAll(() => {
  vi.useRealTimers();
  rmSync(dossier, { recursive: true, force: true });
});
beforeEach(() => {
  etat.usager = null;
});

describe('ce que tout le monde lit', () => {
  it('la liste : les challenges publiés, leurs dates, et le total seulement à partir du seuil', async () => {
    const reponse = await liste.GET(demande(''));
    const { challenges } = (await reponse.json()) as { challenges: Record<string, unknown>[] };
    expect(challenges.map((c) => c.slug).sort()).toEqual(['ouvert', 'petit']);
    expect(challenges.find((c) => c.slug === 'petit')).toEqual({
      slug: 'petit',
      page: 'https://essai.example.test/challenges/petit',
      phase: 'en-cours',
      demonstration: false,
      titre: { fr: 'Essai collectif', en: 'Collective trial' },
      accroche: { fr: 'Accroche d’essai.', en: 'Trial tagline.' },
      debut: ajouterJoursIso(AUJOURDHUI, -3),
      fin: ajouterJoursIso(AUJOURDHUI, 10),
      fuseau: 'America/Montreal',
      objectifM: 100_000,
      total: null,
    });
    expect(challenges.find((c) => c.slug === 'ouvert')?.total).toMatchObject({
      metres: 5200,
      sorties: 1,
      participants: SEUIL_PUBLIC,
    });
  });

  it('la liste d’une phase, et le refus d’une phase inconnue', async () => {
    const phase = async (nom: string) => liste.GET(demande(`?phase=${nom}`));
    expect(await (await phase('terminee')).json()).toEqual({ challenges: [] });
    expect((await (await phase('en-cours')).json()).challenges).toHaveLength(2);
    expect((await phase('bientot')).status).toBe(400);
  });

  it('un challenge : son règlement versionné et ses semaines', async () => {
    const lu = (await (await fiche.GET(demande('/ouvert'), params('ouvert'))).json()) as Record<string, unknown>;
    expect(lu).toMatchObject({
      slug: 'ouvert',
      description: { fr: 'Description d’essai.', en: 'Trial description.' },
      reglement: [{ version: 1, enVigueur: true, regles: REGLES_PAR_DEFAUT }],
    });
    expect((lu.semaines as unknown[]).length).toBeGreaterThanOrEqual(2);
  });

  it('la progression : le total et chaque semaine, sans personne', async () => {
    const lu = (await (await progression.GET(demande('/ouvert/progression'), params('ouvert'))).json()) as object;
    expect(Object.keys(lu).sort()).toEqual(['objectifM', 'phase', 'semaines', 'slug', 'total']);
  });

  it('aucune réponse ne se garde en cache, et l’anglais n’en sort pas tant que le site ne le sert pas', async () => {
    for (const reponse of [
      await liste.GET(demande('')),
      await fiche.GET(demande('/ouvert'), params('ouvert')),
      await fiche.GET(demande('/absent'), params('absent')),
      await moi.GET(demande('/ouvert/moi'), params('ouvert')),
    ]) {
      expect(reponse.headers.get('cache-control')).toBe('no-store');
    }
    const challenge = await campagnes.campagneParAdresse('ouvert', { usagerId: null, estAdmin: false });
    if (!challenge) throw new Error('Challenge absent.');
    expect(JSON.stringify(ficheApi(challenge, ['fr']))).not.toMatch(/Collective|Trial|"en"/);
  });

  it('un brouillon n’existe pas, même pour l’équipe', async () => {
    etat.usager = { id: 'equipe', estAdmin: true };
    for (const route of [fiche, progression, moi]) {
      const reponse = await route.GET(demande('/brouillon'), params('brouillon'));
      expect([reponse.status, await reponse.json()]).toEqual([404, { erreur: 'introuvable' }]);
    }
  });

  it('ni nom, ni titre, ni note, ni identifiant interne ; la réponse ne change pas avec la personne connectée', async () => {
    const lire = async () =>
      (
        await Promise.all(
          [
            await liste.GET(demande('')),
            await fiche.GET(demande('/ouvert'), params('ouvert')),
            await progression.GET(demande('/ouvert/progression'), params('ouvert')),
          ].map((r) => r.text()),
        )
      ).join('\n');
    const anonyme = await lire();
    expect(anonyme).not.toMatch(/membre-|secret|secrète|"id"|"moi"|"statut"/);
    etat.usager = { id: 'membre-1', estAdmin: false };
    expect(await lire()).toBe(anonyme);
  });
});

describe('docs/api.md', () => {
  it('chaque exemple porte les champs d’une vraie réponse', async () => {
    etat.usager = { id: 'membre-1', estAdmin: false };
    for (const [adresse, reponse] of [
      ['GET /api/challenges', await liste.GET(demande(''))],
      ['GET /api/challenges/[slug]', await fiche.GET(demande('/ouvert'), params('ouvert'))],
      ['GET /api/challenges/[slug]/progression', await progression.GET(demande('/ouvert'), params('ouvert'))],
      ['GET /api/challenges/[slug]/moi', await moi.GET(demande('/ouvert/moi'), params('ouvert'))],
    ] as const) {
      expect(reponse.status, adresse).toBe(200);
      expect(ecartsAvec(exempleDe(adresse), await reponse.json()), adresse).toEqual([]);
    }
  });
});

describe('ma participation', () => {
  const lire = async (slug: string) => moi.GET(demande(`/${slug}/moi`), params(slug));

  it('demande une session', async () => {
    const refus = await lire('ouvert');
    expect([refus.status, await refus.json()]).toEqual([401, { erreur: 'connexion' }]);
  });

  it('dit les miennes : distance, semaines, et pourquoi une sortie ne compte pas ; null sans inscription', async () => {
    etat.usager = { id: 'membre-1', estAdmin: false };
    const { participation } = await (await lire('ouvert')).json();
    expect(participation).toMatchObject({ statut: 'active', metres: 5200, comptees: 1 });
    expect(participation.sorties).toEqual([expect.objectContaining({ distanceM: 5200, metres: 5200, raison: null })]);
    etat.usager = { id: 'membre-2', estAdmin: false };
    expect((await (await lire('ouvert')).json()).participation).toMatchObject({ metres: 0, sorties: [] });
    expect(await (await lire('petit')).json()).toEqual({ participation: null });
  });
});
