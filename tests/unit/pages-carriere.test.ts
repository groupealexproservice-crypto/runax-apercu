import { readdirSync, readFileSync } from 'node:fs';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import { liens, textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Passeport de carrière et brouillon d'essai, rendus par le serveur dans chaque langue, puis le document à télécharger.
 * Le compte et le stockage sont simulés ; ce que le service lit est vérifié dans tests/partages/carriere.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: { id: 'membre', pseudo: 'test-membre', courriel: 'membre@example.test' } as { id: string } | null,
  sorties: [] as unknown[],
  objectifs: [] as unknown[],
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('@/lib/i18n/serveur', async () => {
  const { cibleDuLien } = await vi.importActual<typeof import('@/lib/i18n/pages')>('@/lib/i18n/pages');
  return {
    langueDeLaRequete: async () => etat.langue,
    adresseDansLaLangue: async (href: string) => cibleDuLien(etat.langue, href).href,
  };
});
vi.mock('@/lib/serveur/vue', () => ({
  exigerUsager: async (suite: string) => {
    if (!etat.usager) throw new Error(`connexion puis ${suite}`);
    return etat.usager;
  },
  usagerCourant: async () => etat.usager,
}));
vi.mock('@/lib/serveur/carriere', async () => {
  const { passeportDe } = await vi.importActual<typeof import('@/lib/career/carriere')>('@/lib/career/carriere');
  type Lues = Parameters<typeof passeportDe>;
  return {
    lirePasseport: async () => {
      const sorties = etat.sorties as unknown as Lues[0];
      const lire = (journal: Lues[0]) => passeportDe(journal, etat.objectifs as unknown as Lues[1], '2027-06-15');
      const permises = sorties.filter(({ origine }) => origine !== 'strava');
      return {
        ...{ passeport: lire(sorties), montrable: lire(permises) },
        horsDocument: sorties.length - permises.length,
      };
    },
  };
});
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  notFound: () => {
    throw new Error('404');
  },
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const passeport = await import('@/app/mon-espace/carriere/page');
const brouillon = await import('@/app/mon-espace/carriere/brouillon/page');
const { GET } = await import('@/app/mon-espace/carriere/document/route');

async function rendre(langue: Locale, page: () => Promise<ReactNode> = passeport.default): Promise<string> {
  etat.langue = langue;
  const html = renderToStaticMarkup(
    createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, await page()),
  ).replace(/[\u00a0\u202f]/g, ' ');
  if (langue === 'en') verifierAnglais(html);
  return html;
}
const enPhrases = (html: string) => textes(html).join(' ').replace(/\s+/g, ' ');

const sortie = (id: string, date: string, dureeS: number, autre: object = {}) => ({
  ...{
    id,
    date,
    dureeS,
    titre: `Parc ${id}`,
    distanceM: 10_000,
    allure: '4:30 /km',
    sport: 'course',
    terrain: 'route',
  },
  ...{ deniveleM: null, origine: 'saisie', doublonDe: null },
  ...autre,
});
const objectif = (id: string, autre: object = {}) => ({
  ...{ id, nature: 'course', titre: 'Quai X', date: '2027-05-02', fuseau: 'America/Montreal', distanceM: 10_000 },
  ...{ priorite: 'A', objectifS: 2700, terrain: null, note: 'note privée', etat: 'couru', resultatS: 2690 },
  sortieId: null,
  ...autre,
});

beforeAll(() => void vi.useFakeTimers({ now: new Date('2027-06-15T15:00:00.000Z'), toFake: ['Date'] }));
afterAll(() => void vi.useRealTimers());
beforeEach(() => {
  Object.assign(etat, { langue: 'fr', sorties: [], objectifs: [] });
  etat.usager = { id: 'membre', pseudo: 'test-membre', courriel: 'membre@example.test' } as { id: string };
});

describe('passeport de carrière', () => {
  it('vide, il le dit, propose le geste suivant et ne donne aucun document', async () => {
    const html = await rendre('fr');
    expect(enPhrases(html)).toContain('Votre passeport est encore vide.');
    expect(enPhrases(html)).toContain('Rien ici n’est certifié.');
    expect(liens(html)).toEqual(
      expect.arrayContaining(['/mon-espace/sorties/nouvelle', '/outils/import', '/mon-espace/objectifs/nouveau']),
    );
    expect(html).not.toContain('/mon-espace/carriere/document');
    expect(enPhrases(await rendre('en'))).toContain('Your passport is still empty.');
  });

  it('chaque ligne mène à sa source, dans les deux langues, et rien de privé n’y est', async () => {
    etat.sorties = [sortie('a', '2027-05-02', 2690, { origine: 'fichier' }), sortie('b', '2026-05-02', 2800)];
    etat.objectifs = [
      objectif('o', { resultatS: null, sortieId: 'a' }),
      objectif('p', { titre: 'But X', nature: 'personnel', objectifS: null, resultatS: null, date: '2027-02-01' }),
    ];
    const html = await rendre('fr');
    const texte = enPhrases(html);
    for (const attendu of [
      'Meilleures marques 10 km 44:50 4:30 /km · Route Parc a · 2 mai 2027 Journal, fichier de montre',
      'Pas encore de sortie à cette mesure : 1 km, 5 km, semi-marathon et marathon.',
      'But X · But personnel',
      'Marqué atteint par vous',
      'Votre journal commence le 2 mai 2026',
      '2027, en cours',
      '1:50 de moins',
      'Première saison',
    ]) {
      expect(texte).toContain(attendu);
    }
    expect(texte).not.toContain('note privée');
    expect(texte).not.toContain('Strava');
    expect(liens(html)).toEqual(
      expect.arrayContaining(['/mon-espace/sorties/a', '/mon-espace/objectifs/o', '/mon-espace/recap/2026']),
    );
    expect(html).toContain('href="/mon-espace/carriere/document" download');
    const anglais = await rendre('en');
    expect(enPhrases(anglais)).toContain('1:50 faster');
    expect(anglais).toContain('href="/en/mon-espace/carriere/document" download');
  });

  it('dit combien de sorties Strava le document laissera de côté', async () => {
    etat.sorties = [sortie('a', '2027-05-02', 2690, { origine: 'strava' }), sortie('b', '2027-05-09', 2800)];
    const texte = enPhrases(await rendre('fr'));
    expect(texte).toContain('Journal, Strava');
    expect(texte).toContain('1 sortie venue de Strava n’y sera pas');
    const reponse = await GET();
    const ecrit = await reponse.text();
    expect(ecrit).toContain('Parc b');
    expect(ecrit).not.toContain('Parc a');
  });

  it('le document se télécharge dans la langue de la page, pour la personne connectée seulement', async () => {
    etat.sorties = [sortie('a', '2027-05-02', 2690)];
    for (const [langue, nom] of [
      ['fr', 'runax-passeport-2027-06-15.html'],
      ['en', 'runax-passport-2027-06-15.html'],
    ] as const) {
      etat.langue = langue;
      const reponse = await GET();
      expect(reponse.headers.get('content-disposition')).toBe(`attachment; filename="${nom}"`);
      expect(reponse.headers.get('cache-control')).toBe('no-store');
      expect(await reponse.text()).toContain('test-membre');
    }
    etat.usager = null;
    await expect(GET()).rejects.toThrow('connexion puis /mon-espace/carriere');
  });
});

describe('brouillon d’essai du passeport', () => {
  it('reste introuvable hors des comptes fictifs de l’environnement d’essai', async () => {
    await expect(rendre('fr', brouillon.default)).rejects.toThrow('404');
  });
});

describe('styles du passeport', () => {
  it('ne touchent rien d’autre : aucune de leurs classes n’existe dans une autre feuille', () => {
    const classes = (nom: string) =>
      readFileSync(`app/styles/${nom}`, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .match(/\.[a-z][\w-]*/g) ?? [];
    const miennes = new Set(classes('carriere.css'));
    expect(miennes.size).toBeGreaterThan(0);
    const autres = readdirSync('app/styles').filter((nom) => nom.endsWith('.css') && nom !== 'carriere.css');
    for (const nom of autres) {
      expect(
        classes(nom).filter((classe) => miennes.has(classe)),
        nom,
      ).toEqual([]);
    }
  });
});
