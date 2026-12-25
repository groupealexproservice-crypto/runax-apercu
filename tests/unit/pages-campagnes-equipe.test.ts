import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import { REGLES_PAR_DEFAUT } from '@/lib/domain/campagnes';
import type { FicheCampagne, LigneCampagne } from '@/lib/serveur/campagnes';
import { liens, textes } from '../partages/pages-rendues';

/**
 * Administration des challenges collectifs (/administration/challenges), en français : la liste, un nouveau challenge et
 * la fiche, selon son état. Le compte, les données et les actions sont simulés ; les règles du serveur sont dans
 * tests/partages/campagnes-serveur.ts et les gestes dans tests/unit/actions-campagnes.test.ts.
 */
const etat = vi.hoisted(() => ({
  compte: { id: 'equipe', estAdmin: true } as { id: string; estAdmin: boolean } | null,
  formulaire: {} as EtatForm,
  liste: [] as LigneCampagne[],
  fiche: null as FicheCampagne | null,
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return { ...react, useActionState: (action: unknown) => [etat.formulaire, action, false] };
});
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  notFound: () => {
    throw new Error('page introuvable');
  },
  redirect: (adresse: string) => {
    throw new Error(`redirection vers ${adresse}`);
  },
}));
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => etat.compte,
  vueDe: (compte: { id: string; estAdmin: boolean }) => ({ usagerId: compte.id, estAdmin: compte.estAdmin }),
}));
vi.mock('@/lib/serveur/campagnes', () => ({
  campagnesPourEquipe: async () => etat.liste,
  campagnePourEquipe: async (_vue: unknown, id: string) => (etat.fiche?.id === id ? etat.fiche : null),
  nomsDesManques: (manque: readonly string[]) => manque.join(' et '),
}));
vi.mock('@/lib/actions/campagnes-equipe', () => ({
  enregistrerChallenge: async () => ({}),
  enregistrerReglement: async () => ({}),
  creerPiloteMontreal: async () => ({}),
  gererChallenge: async () => ({}),
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const liste = await import('@/app/administration/challenges/page');
const nouveau = await import('@/app/administration/challenges/nouveau/page');
const fiche = await import('@/app/administration/challenges/[id]/page');

const LIGNE: LigneCampagne = {
  id: 'c1',
  slug: 'hiver',
  statut: 'publiee',
  phase: 'en-cours',
  demonstration: false,
  titreFr: 'Hiver ensemble',
  titreEn: 'Winter together',
  accrocheFr: 'Accroche.',
  accrocheEn: 'Tagline.',
  debut: '2026-12-01',
  fin: '2026-12-13',
  fuseau: 'America/Montreal',
  objectifM: 2_000_000,
  total: null,
  participants: 3,
  metres: 41_500,
};

const semaine = (
  numero: number,
  debut: string,
  fin: string,
  plus: Partial<FicheCampagne['semaines'][number]> = {},
) => ({
  id: `s${numero}`,
  campagneId: 'c1',
  numero,
  debut,
  fin,
  etat: 'ouverte' as const,
  closeLe: null,
  metres: null,
  activites: null,
  participants: null,
  admissibles: null,
  rappeleeLe: null,
  clotureLe: '2026-12-17',
  cloturable: false,
  ...plus,
});

const FICHE: FicheCampagne = {
  id: 'c1',
  slug: 'hiver',
  statut: 'publiee',
  phase: 'en-cours',
  demonstration: false,
  titreFr: 'Hiver ensemble',
  titreEn: 'Winter together',
  accrocheFr: 'Accroche.',
  accrocheEn: 'Tagline.',
  descriptionFr: 'Description.',
  descriptionEn: 'Description.',
  debut: '2026-12-01',
  fin: '2026-12-13',
  fuseau: 'America/Montreal',
  objectifM: 2_000_000,
  creeParId: 'equipe',
  creeLe: '2026-11-20T15:00:00.000Z',
  modifieLe: '2026-11-21T15:00:00.000Z',
  publieeLe: '2026-11-22T15:00:00.000Z',
  archiveeLe: null,
  departAnnonceLe: null,
  manque: [],
  versions: [
    {
      version: 1,
      effetLe: '2026-12-01',
      creeLe: '2026-11-20T15:00:00.000Z',
      regles: { ...REGLES_PAR_DEFAUT, distanceMinM: 1500, sports: ['course', 'marche'], plafondJourM: 30_000 },
      resumeFr: '',
      resumeEn: '',
    },
  ],
  semaines: [
    semaine(1, '2026-12-01', '2026-12-06', {
      etat: 'close',
      closeLe: '2026-12-10T05:00:00.000Z',
      metres: 30_000,
      activites: 5,
      participants: 3,
      admissibles: 2,
    }),
    semaine(2, '2026-12-07', '2026-12-13'),
  ],
  compteur: { campagneId: 'c1', metres: 41_500, activites: 7, participants: 3, calculeLe: '2026-12-09T15:00:00.000Z' },
  departs: 1,
  exclusions: [{ raison: 'distance', sorties: 2 }],
};

async function rendre(page: () => Promise<ReactNode>): Promise<string> {
  const contenu = await page();
  return renderToStaticMarkup(
    createElement(FournisseurLangue, { langue: 'fr', langues: ['fr', 'en'] }, contenu),
  ).replace(/[\u00a0\u202f]/g, ' ');
}
const rendreListe = (avis?: string) =>
  rendre(() => liste.default({ searchParams: Promise.resolve(avis ? { avis } : {}) }));
const rendreFiche = (avis?: string) =>
  rendre(() =>
    fiche.default({
      params: Promise.resolve({ id: 'c1' }),
      searchParams: Promise.resolve(avis ? { avis } : {}),
    }),
  );
const dit = (html: string) => {
  const tout = textes(html).join(' ').replace(/\s+/g, ' ');
  return (phrase: string) => tout.includes(phrase);
};
/** Valeur d'un champ du formulaire, par son nom ; null si le champ n'y est pas. */
const champ = (html: string, nom: string) => {
  const balise = new RegExp(`<(?:input|select|textarea)[^>]* name="${nom}"[^>]*>`).exec(html)?.[0];
  if (!balise) return null;
  return { valeur: /value="([^"]*)"/.exec(balise)?.[1] ?? '', cache: balise.includes('type="hidden"'), balise };
};
/** Gestes proposés, dans l'ordre de la page. React écrit les attributs dans son ordre à lui. */
const gestes = (html: string) =>
  [...html.matchAll(/<button[^>]*>/g)]
    .filter(([balise]) => balise.includes('name="geste"'))
    .map(([balise]) => /value="([^"]+)"/.exec(balise)?.[1]);

/** Titres des parties, dans l'ordre de la page. */
const parties = (html: string) => [...html.matchAll(/<h2 id="[^"]+">([^<]+)<\/h2>/g)].map(([, titre]) => titre);

beforeEach(() => {
  etat.compte = { id: 'equipe', estAdmin: true };
  etat.formulaire = {};
  etat.liste = [];
  etat.fiche = FICHE;
});

describe('accès', () => {
  it('sans connexion, la connexion ; hors de l’équipe, la page n’existe pas', async () => {
    const pages = [rendreListe, () => rendre(() => nouveau.default()), rendreFiche];
    const adresses = ['', '/nouveau', '/c1'].map((fin) => `/administration/challenges${fin}`);
    for (const [rang, page] of pages.entries()) {
      etat.compte = null;
      await expect(page()).rejects.toThrow(`redirection vers /compte/connexion?suite=${adresses[rang]}`);
      etat.compte = { id: 'ana', estAdmin: false };
      await expect(page()).rejects.toThrow('page introuvable');
    }
    etat.compte = { id: 'equipe', estAdmin: true };
    etat.fiche = null;
    await expect(rendreFiche()).rejects.toThrow('page introuvable');
  });
});

describe('liste des challenges collectifs', () => {
  it('vide, propose de préparer un challenge ou le pilote de Montréal', async () => {
    const html = await rendreListe();
    expect(dit(html)('Aucun challenge collectif pour l’instant.')).toBe(true);
    expect(liens(html)).toContain('/administration/challenges/nouveau');
    expect(dit(html)('Préparer le pilote de Montréal')).toBe(true);
    expect(html).not.toContain('<table');
  });

  it('montre l’état, les dates et les nombres réels de chaque challenge', async () => {
    etat.liste = [
      LIGNE,
      { ...LIGNE, id: 'c2', titreFr: 'Printemps', statut: 'brouillon', phase: 'a-venir', participants: 0, metres: 0 },
    ];
    const contient = dit(await rendreListe('supprime'));
    expect(contient('Hiver ensemble Publié, en cours Du 1er au 13 décembre 2026 3 41,5 km')).toBe(true);
    expect(contient('Printemps Brouillon')).toBe(true);
    expect(contient('Brouillon supprimé.')).toBe(true);
  });
});

describe('nouveau challenge', () => {
  it('formulaire vide, à l’heure de Montréal ; un refus se lit sous son champ et la saisie reste', async () => {
    const vierge = await rendre(() => nouveau.default());
    expect(champ(vierge, 'fuseau')?.valeur).toBe('America/Montreal');
    expect(champ(vierge, 'titreFr')?.valeur).toBe('');
    expect(champ(vierge, 'campagneId')).toBeNull();
    etat.formulaire = {
      message: 'À corriger.',
      erreurs: { slug: 'Adresse refusée.' },
      valeurs: { slug: 'Été !', titreEn: 'Summer' },
    };
    const refuse = await rendre(() => nouveau.default());
    expect(champ(refuse, 'slug')?.valeur).toBe('Été !');
    expect(champ(refuse, 'slug')?.balise).toContain('aria-invalid="true"');
    expect(champ(refuse, 'titreEn')?.valeur).toBe('Summer');
    expect(dit(refuse)('Adresse refusée.')).toBe(true);
  });
});

describe('fiche d’un challenge', () => {
  it('brouillon incomplet : ce qui manque, sans bouton pour publier ; tout se modifie encore', async () => {
    etat.fiche = {
      ...FICHE,
      statut: 'brouillon',
      phase: 'a-venir',
      publieeLe: null,
      compteur: null,
      departs: 0,
      exclusions: [],
      manque: ['titreEn', 'accrocheEn'],
    };
    const html = await rendreFiche('pilote');
    const contient = dit(html);
    expect(contient('Avant de publier, il manque titreEn et accrocheEn.')).toBe(true);
    expect(contient('relisez chaque texte')).toBe(true);
    // Ce qui manque, puis de quoi le compléter.
    expect(parties(html)).toEqual(['Publication', 'Textes et objectif', 'Règlement', 'Semaines']);
    expect(gestes(html)).toEqual(['supprimer']);
    expect(champ(html, 'slug')).toMatchObject({ valeur: 'hiver', cache: false });
    expect(champ(html, 'debut')).toMatchObject({ valeur: '2026-12-01', cache: false });
    expect(champ(html, 'objectifKm')?.valeur).toBe('2000');
    // Un brouillon récrit sa première version : ni date d'effet, ni résumé.
    expect(champ(html, 'distanceMinKm')?.valeur).toBe('1,5');
    expect(champ(html, 'effetLe')).toBeNull();
    expect(liens(html)).toContain('/challenges/hiver');
  });

  it('brouillon complet : la publication demande un second geste, qui dit ce qui se fige', async () => {
    etat.fiche = {
      ...FICHE,
      statut: 'brouillon',
      phase: 'a-venir',
      publieeLe: null,
      compteur: null,
      exclusions: [],
      departs: 0,
    };
    const html = await rendreFiche();
    expect(gestes(html)).toEqual(['publier', 'supprimer']);
    expect(html).toMatch(/<details[^>]*>\s*<summary>Publier le challenge<\/summary>/);
    expect(dit(html)('L’adresse, les dates et le fuseau ne changeront plus.')).toBe(true);
  });

  it('publié : adresse, dates et fuseau figés ; suivi, raisons, semaines et nouvelle version du règlement', async () => {
    const html = await rendreFiche();
    const contient = dit(html);
    for (const nom of ['slug', 'debut', 'fin', 'fuseau']) expect(champ(html, nom)?.cache, nom).toBe(true);
    expect(champ(html, 'titreFr')).toMatchObject({ valeur: 'Hiver ensemble', cache: false });
    expect(parties(html)).toEqual(['Suivi', 'Semaines', 'Règlement', 'Textes et objectif']);
    expect(contient('Participants 3')).toBe(true);
    expect(contient('Calculé le 9 décembre 2026 à 10 h 00 (heure de Montréal).')).toBe(true);
    // Un tableau qui défile se parcourt au clavier et dit son nom.
    const cadres = [...html.matchAll(/<div class="table-wrap"[^>]*>/g)].map(([balise]) => balise);
    expect(cadres).toHaveLength(2);
    for (const cadre of cadres) {
      const legende = /aria-labelledby="([^"]+)"/.exec(cadre)?.[1];
      expect(cadre).toContain('tabindex="0"');
      expect(cadre).toContain('role="region"');
      expect(html).toContain(`<caption id="${legende}">`);
    }
    expect(contient('Total 41,5 km')).toBe(true);
    expect(contient('Départs 1')).toBe(true);
    expect(contient('Plus courte que la distance minimale. 2')).toBe(true);
    expect(contient('Close le 10 décembre 2026')).toBe(true);
    expect(contient('Se clôt le 17 décembre 2026')).toBe(true);
    expect(gestes(html)).toEqual(['recalculer', 'archiver']);
    // Nouvelle version : préremplie avec les règles actuelles, datée et résumée dans les deux langues.
    expect(champ(html, 'sport-marche')?.balise).toContain('checked');
    expect(champ(html, 'sport-course')?.balise).toContain('checked');
    expect(champ(html, 'plafondJourKm')?.valeur).toBe('30');
    for (const nom of ['effetLe', 'resumeFr', 'resumeEn']) expect(champ(html, nom), nom).not.toBeNull();
  });

  it('mène aux lots et aux tirages, publié comme en brouillon', async () => {
    expect(liens(await rendreFiche())).toContain('/administration/challenges/c1/concours');
    etat.fiche = { ...FICHE, statut: 'brouillon', publieeLe: null };
    expect(liens(await rendreFiche())).toContain('/administration/challenges/c1/concours');
  });

  it('dit ce qui vient de changer', async () => {
    expect(dit(await rendreFiche('publie'))('Challenge publié : sa page est ouverte à tous.')).toBe(true);
    expect(dit(await rendreFiche('archive'))('ses semaines sont closes, sa page reste lisible.')).toBe(true);
    expect(await rendreFiche('inconnu')).not.toContain('form-status');
  });

  it('une semaine dont le délai est passé se clôt depuis la fiche', async () => {
    etat.fiche = { ...FICHE, semaines: [semaine(1, '2026-12-01', '2026-12-06', { cloturable: true })] };
    const html = await rendreFiche();
    expect(gestes(html)).toContain('clore');
    expect(champ(html, 'periodeId')).toMatchObject({ valeur: 's1', cache: true });
  });

  it('terminé ou archivé : ni règlement à changer, ni archive à refaire ; les textes se corrigent encore', async () => {
    etat.fiche = { ...FICHE, statut: 'archivee', phase: 'terminee', archiveeLe: '2026-12-15T15:00:00.000Z' };
    const html = await rendreFiche();
    expect(gestes(html)).toEqual(['recalculer']);
    expect(champ(html, 'distanceMinKm')).toBeNull();
    expect(champ(html, 'titreFr')).not.toBeNull();
    expect(dit(html)('Archivé le 15 décembre 2026')).toBe(true);
  });

  it('après un refus, une case décochée reste décochée', async () => {
    etat.formulaire = { message: 'Refus.', valeurs: { 'sport-course': '', 'sport-marche': 'on', saisieManuelle: '' } };
    const html = await rendreFiche();
    expect(champ(html, 'sport-course')?.balise).not.toContain('checked');
    expect(champ(html, 'sport-marche')?.balise).toContain('checked');
    expect(champ(html, 'saisieManuelle')?.balise).not.toContain('checked');
  });
});
