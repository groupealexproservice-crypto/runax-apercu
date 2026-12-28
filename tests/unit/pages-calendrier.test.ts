import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Objectif } from '@/lib/domain/objectifs';
import { genererPlan } from '@/lib/domain/plan';
import type { PlanEnregistre } from '@/lib/domain/plans-enregistres';
import type { Locale } from '@/lib/i18n/locales';
import type { EntreeCalendrier } from '@/lib/serveur/calendrier';
import { liens, textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Calendrier de Mon espace et place d'un plan dans ce calendrier, rendus par le serveur dans chaque langue : ce qui se
 * contredit et la règle qui le dit, la semaine d'avant chaque course, les jours, et les gestes offerts. Le compte et le
 * stockage sont simulés ; ce qu'ils réunissent est vérifié dans tests/partages/calendrier.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  entrees: [] as EntreeCalendrier[],
  programmes: [] as { id: string; titre: string }[],
  plan: null as unknown,
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({ exigerUsager: async () => ({ id: 'membre' }), usagerCourant: async () => null }));
vi.mock('@/lib/serveur/calendrier', () => ({ calendrierDe: async () => etat.entrees }));
vi.mock('@/lib/serveur/coaching', () => ({ programmesPubliesPour: async () => etat.programmes }));
vi.mock('@/lib/serveur/journal', () => ({ journalDe: async () => [] }));
vi.mock('@/lib/serveur/objectifs', () => ({}));
vi.mock('@/lib/serveur/plans-enregistres', () => ({ planDe: async () => etat.plan }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const calendrier = await import('@/app/mon-espace/calendrier/page');
const duPlan = await import('@/app/mon-espace/plans/[id]/calendrier/page');

async function rendre(langue: Locale, page: () => Promise<ReactNode>): Promise<string> {
  etat.langue = langue;
  const html = renderToStaticMarkup(
    createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, await page()),
  ).replace(/[\u00a0\u202f]/g, ' ');
  if (langue === 'en') verifierAnglais(html);
  return html;
}
/** Textes de la page, bout à bout : une phrase coupée par une balise se lit comme à l'écran. */
const enPhrases = (html: string) => textes(html).join(' ').replace(/\s+/g, ' ');
const lire = async (langue: Locale) => enPhrases(await rendre(langue, calendrier.default));

const PLAN = { id: 'p', titre: 'Plan X', langue: 'fr' as Locale };
const course = (champs: Partial<Objectif> = {}): EntreeCalendrier => ({
  ...{ type: 'course', id: 'o', nature: 'course', titre: '', date: '2027-05-02', fuseau: 'America/Montreal' },
  ...{ distanceM: 10_000, priorite: 'A', objectifS: 2700, terrain: null, note: 'note privée', etat: 'prevu' },
  ...{ resultatS: null, sortieId: null },
  ...champs,
});
const seance = (date: string, dure: boolean, titre = dure ? 'Seuil' : 'Footing facile'): EntreeCalendrier => ({
  ...{ type: 'plan', id: `p-${date}`, date, plan: PLAN, titre, dureeMin: 40, dure },
});
const repetitions: EntreeCalendrier = {
  ...{ type: 'repetitions', id: 'r', date: '2027-05-01', plan: PLAN, nombre: 4, metres: 1000, allureSecKm: 270 },
  dure: true,
};
const lab: EntreeCalendrier = {
  type: 'seance',
  id: 's',
  date: '2027-05-01',
  dureeS: 2460,
  distanceM: null,
  dure: null,
};

beforeAll(() => void vi.useFakeTimers({ now: new Date('2027-03-01T15:00:00.000Z'), toFake: ['Date'] }));
afterAll(() => void vi.useRealTimers());
beforeEach(() => void Object.assign(etat, { langue: 'fr', entrees: [], programmes: [], plan: null }));

describe('calendrier', () => {
  it('vide, il le dit et propose le geste suivant, sans rien à vérifier', async () => {
    const html = await rendre('fr', calendrier.default);
    const texte = enPhrases(html);
    for (const attendu of ['Aucun objectif à venir.', 'Rien de prévu pour l’instant.'])
      expect(texte).toContain(attendu);
    for (const absent of ['À vérifier', 'Ce que cette page compare', 'Programme de votre coach', 'Plus tard']) {
      expect(texte).not.toContain(absent);
    }
    expect(liens(html)).toEqual(
      expect.arrayContaining(['/mon-espace/objectifs/nouveau', '/mon-espace/plans', '/mon-espace/performance']),
    );
    expect(await lire('en')).toContain('No upcoming goal.');
  });

  it('dit chaque conflit avec sa date, ce qui s’y trouve et sa règle', async () => {
    etat.entrees = [
      seance('2027-05-01', true),
      course(),
      course({ id: 'o2', titre: 'Parc X', distanceM: 5000, priorite: 'C', objectifS: null }),
      seance('2027-05-02', true, 'Sortie longue'),
    ];
    const html = await rendre('fr', calendrier.default);
    const texte = enPhrases(html);
    const ordre = [
      ...[
        'À vérifier',
        'Séance dure la veille d’une course A',
        '1er mai 2027',
        'Seuil',
        'Course de 10 km',
        'Priorité A',
      ],
      ...['Cette séance tombe la veille', 'Plusieurs courses le même jour', '2 mai 2027', 'Course de 10 km', 'Parc X'],
      ...['Priorité C', 'Séance dure le jour d’une course', '2 mai 2027', 'Sortie longue', 'Vos objectifs'],
    ];
    let depuis = 0;
    for (const attendu of ordre) {
      depuis = texte.indexOf(attendu, depuis);
      expect(depuis, attendu).toBeGreaterThan(-1);
    }
    expect(texte).toContain('Rien n’est changé dans vos plans, c’est à vous de décider.');
    expect(texte).not.toContain('note privée');
    expect(liens(html)).toEqual(expect.arrayContaining(['/mon-espace/objectifs/o2', '/mon-espace/plans/p']));
    const plan = { ...PLAN, langue: 'en' as Locale };
    etat.entrees = [{ ...seance('2027-05-01', true, 'Threshold'), plan } as EntreeCalendrier, course()];
    const anglais = await lire('en');
    for (const attendu of ['To check', 'Hard session on the eve of an A race', 'Threshold', '10 km race']) {
      expect(anglais).toContain(attendu);
    }
  });

  it('sous chaque course, la semaine d’avant : ce qui est prévu, et ce qui est dur', async () => {
    etat.entrees = [seance('2027-04-27', true), seance('2027-04-29', false), lab, course()];
    expect(await lire('fr')).toMatch(
      /La semaine d’avant, du 25 avril 2027 au 1(er)? mai 2027 : 3 séances prévues, dont 1 dure\./,
    );
    etat.entrees = [lab, repetitions, course()];
    expect(await lire('en')).toContain(
      'The week before, from April 25, 2027 to May 1, 2027: 2 planned sessions, including 1 hard one.',
    );
    // Une durée seule, sans nature, n'est jamais dite dure ni comparée.
    etat.entrees = [lab, course()];
    const texte = await lire('fr');
    expect(texte).toContain(': 1 séance prévue.');
    expect(texte).not.toContain('À vérifier');
    expect(texte).toContain('Séance prévue · 41:00');
    etat.entrees = [course()];
    expect(await lire('fr')).toContain('mai 2027 : aucune séance prévue.');
    etat.entrees = [course({ id: 'jour', date: '2027-03-01' }), course({ date: '2027-03-04' })];
    const proche = await lire('fr');
    expect(proche).toContain('D’ici là : aucune séance prévue.');
    expect(proche.match(/D’ici là|La semaine d’avant/g)).toHaveLength(1);
  });

  it('un but personnel a sa ligne et sa priorité, sans semaine d’avant ni comparaison', async () => {
    const but = { ...course({ nature: 'personnel', titre: 'But X', distanceM: null, objectifS: null }), type: 'but' };
    etat.entrees = [repetitions, but as EntreeCalendrier];
    const texte = await lire('fr');
    expect(texte).toContain('But personnel · But X · Priorité A');
    expect(texte).toContain('4 répétitions de 1000 m · allure visée 4:30 /km · séance dure · Plan X');
    for (const absent of ['À vérifier', 'La semaine d’avant', 'Ce que cette page compare']) {
      expect(texte).not.toContain(absent);
    }
  });

  it('au-delà de quatorze jours datés, la suite se déplie, sans rien perdre', async () => {
    const jours = Array.from({ length: 16 }, (_, i) => `2027-03-${String(i + 1).padStart(2, '0')}`);
    etat.entrees = jours.map((jour) => seance(jour, false));
    const html = await rendre('fr', calendrier.default);
    expect(html.match(/<time /g)).toHaveLength(16);
    const [, suite = ''] = html.split('<details');
    expect(textes(`<${suite}`)[0]).toBe('Plus tard : 2 autres jours');
    expect(suite).toContain('2027-03-15');
    etat.entrees = etat.entrees.slice(0, 15);
    expect(await rendre('fr', calendrier.default)).toContain('Plus tard : 1 autre jour');
    etat.entrees = etat.entrees.slice(0, 14);
    expect(await rendre('fr', calendrier.default)).not.toContain('<details');
  });

  it('le programme d’un coach, sans dates, est nommé avec son lien', async () => {
    etat.programmes = [{ id: 'c', titre: 'Bloc X' }];
    const html = await rendre('fr', calendrier.default);
    expect(enPhrases(html)).toContain('Programme de votre coach Bloc X Il est écrit en texte libre, sans dates');
    expect(liens(html)).toContain('/mon-espace/coaching');
    expect(await lire('en')).toContain('Your coach’s programme Bloc X');
  });
});

describe('calendrier d’un plan', () => {
  const parametres = { discipline: 'route', objectif: '10km', niveau: 'intermediaire', semaines: 4 } as const;
  const enregistre = (debut?: string): PlanEnregistre => ({
    ...{ id: 'p', creeLe: '2027-02-01T00:00:00.000Z', titre: '10 km · 4 semaines · 3 jours par semaine' },
    plan: { ...genererPlan({ ...parametres, joursDisponibles: [1, 3, 6] }), ...(debut ? { debut } : {}) },
  });
  const page = (debut?: string) => () =>
    duPlan.default({ params: Promise.resolve({ id: 'p' }), searchParams: Promise.resolve(debut ? { debut } : {}) });
  const boutons = (html: string) =>
    [...html.matchAll(/<button type="submit"[^>]*>([^<]*)<\/button>/g)].map(([, nom]) => nom);

  it('sans date, il dit comment le placer ; avec un lundi, il l’offre', async () => {
    etat.plan = enregistre();
    const sans = await rendre('fr', page());
    expect(enPhrases(sans)).toContain('Ce plan n’est pas dans votre calendrier.');
    expect(boutons(sans)).toEqual(['Afficher le calendrier']);
    // Un mercredi : la semaine commence au lundi d'avant.
    const avec = await rendre('fr', page('2027-03-10'));
    expect(boutons(avec)).toEqual(['Afficher le calendrier', 'Placer à partir du lundi 8 mars']);
    expect(avec).toContain('name="debut" value="2027-03-08"');
    expect(boutons(await rendre('en', page('2027-03-10')))[1]).toBe('Place it from Monday, March 8');
  });

  it('placé, il s’ouvre à sa date, se déplace et se retire', async () => {
    etat.plan = enregistre('2027-03-01');
    const html = await rendre('fr', page());
    expect(enPhrases(html)).toContain('La semaine 1 commence le lundi 1er mars.');
    expect(enPhrases(html)).toContain('sont dans votre calendrier à partir du lundi 1er mars.');
    expect(boutons(html)).toEqual(['Afficher le calendrier', 'Retirer de mon calendrier']);
    expect(liens(html)).toContain('/mon-espace/calendrier');
    expect(boutons(await rendre('fr', page('2027-03-22')))).toEqual([
      ...['Afficher le calendrier', 'Déplacer au lundi 22 mars', 'Retirer de mon calendrier'],
    ]);
  });

  it('une date qui n’existe pas, ou trop lointaine, ne se place pas', async () => {
    etat.plan = enregistre();
    for (const date of ['2027-02-30', '2040-01-02']) {
      expect(boutons(await rendre('fr', page(date))), date).toEqual(['Afficher le calendrier']);
    }
  });
});
