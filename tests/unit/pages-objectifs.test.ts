import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Objectif } from '@/lib/domain/objectifs';
import type { Locale } from '@/lib/i18n/locales';
import type { SortieJournal } from '@/lib/serveur/journal';
import type { FicheObjectif, ObjectifsDe, ObjectifVu } from '@/lib/serveur/objectifs';
import type { Repetition, SortieRepetee } from '@/lib/serveur/repetitions-course';
import { liens, textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Objectifs de Mon espace, rendus par le serveur dans chaque langue : ce que chaque état demande à la personne, le compte
 * à rebours, le résultat, et qui d'autre voit quoi. Le compte et le service sont simulés.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  liste: null as unknown as ObjectifsDe,
  fiche: null as FicheObjectif | null,
  repetees: null as { repetitions: Repetition[]; candidates: SortieRepetee[] } | null,
  strategies: [] as { strategie: { id: string; nom: string; tempsS: number }; objectif: { id: string } }[],
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return { ...react, useActionState: (action: unknown) => [{}, action, false] };
});
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({ exigerUsager: async () => ({ id: 'membre' }) }));
vi.mock('@/lib/serveur/objectifs', () => ({
  objectifsDe: async () => etat.liste,
  objectifDe: async () => etat.fiche,
}));
vi.mock('@/lib/serveur/repetitions-course', () => ({ repetitionsDe: async () => etat.repetees }));
vi.mock('@/lib/serveur/strategies-course', () => ({ strategiesDe: async () => ({ strategies: etat.strategies }) }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { CarteProchaineCourse } = await import('@/components/objectifs/Objectifs');
const liste = await import('@/app/mon-espace/objectifs/page');
const fiche = await import('@/app/mon-espace/objectifs/[id]/page');
const modifier = await import('@/app/mon-espace/objectifs/[id]/modifier/page');
const nouveau = await import('@/app/mon-espace/objectifs/nouveau/page');

async function rendre(langue: Locale, page: () => Promise<ReactNode>): Promise<string> {
  etat.langue = langue;
  const html = renderToStaticMarkup(
    createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, await page()),
  ).replace(/[\u00a0\u202f]/g, ' ');
  if (langue === 'en') verifierAnglais(html);
  return html;
}
const avecId = (page: { default: (p: { params: Promise<{ id: string }> }) => Promise<ReactNode> }) => () =>
  page.default({ params: Promise.resolve({ id: 'o' }) });
const lire = async (langue: Locale, page: () => Promise<ReactNode>) => textes(await rendre(langue, page)).join(' | ');

const objectif = (champs: Partial<Objectif> = {}): ObjectifVu => ({
  ...{ id: 'o', nature: 'course', titre: '', date: '2027-05-02', fuseau: 'America/Montreal', distanceM: 10_000 },
  ...{ priorite: 'A', objectifS: 2700, terrain: null, note: '', etat: 'prevu', resultatS: null, sortieId: null },
  ...{ version: 'v1' },
  ...champs,
});
const course = { id: 's1', date: '2027-02-28', titre: 'Matin', distanceM: 10_050, dureeS: 2712 } as SortieJournal;
const surLaFiche = (champs: Partial<Objectif>, change: Partial<FicheObjectif> = {}) => {
  etat.fiche = {
    ...{ objectif: objectif(champs), sortie: null, candidates: [], suiviParLeLaboratoire: false, coachLaVoit: false },
    ...change,
  };
};

beforeAll(() => void vi.useFakeTimers({ now: new Date('2027-03-01T15:00:00.000Z'), toFake: ['Date'] }));
afterAll(() => void vi.useRealTimers());
beforeEach(() => {
  etat.liste = { objectifs: [], sorties: {}, laboratoireId: null, coach: null };
  etat.fiche = null;
  etat.repetees = null;
  etat.strategies = [];
});

describe('liste', () => {
  it('vide, elle le dit et propose le geste suivant', async () => {
    const html = await rendre('fr', liste.default);
    expect(html).toContain('Aucun objectif pour l’instant.');
    expect(html).not.toContain('laboratoire');
    expect(liens(html)).toContain('/mon-espace/objectifs/nouveau');
    expect(await lire('en', liste.default)).toContain('No goals yet.');
  });

  it('range les objectifs par ce qu’ils attendent, avec leur compte à rebours et leur résultat', async () => {
    etat.liste.objectifs = [
      objectif({ id: 'loin', titre: 'Grand Marathon X', distanceM: 42_195, objectifS: null, date: '2027-10-10' }),
      objectif({ id: 'proche', priorite: 'B' }),
      objectif({ id: 'oubli', date: '2027-02-28', distanceM: 5000, objectifS: null }),
      objectif({ id: 'fini', date: '2026-10-04', etat: 'couru', sortieId: 's1' }),
      objectif({
        ...{ id: 'but', nature: 'personnel', titre: 'But X', distanceM: null, objectifS: null },
        etat: 'abandonne',
      }),
    ];
    Object.assign(etat.liste, { sorties: { s1: course }, laboratoireId: 'loin' });
    const texte = await lire('fr', liste.default);
    const ordre = [
      ...['À venir', 'Course de 10 km', 'Dans 62 jours', '8 semaines entières', '45:00 · 4:30 /km', 'Priorité B'],
      ...['Grand Marathon X', 'Dans 223 jours', 'Suivie par le laboratoire'],
      ...['À conclure', 'Course de 5 km', 'Hier', 'Terminés', '45:12', 'Abandonnés', 'But X'],
    ];
    let depuis = 0;
    for (const attendu of ordre) {
      depuis = texte.indexOf(attendu, depuis);
      expect(depuis, attendu).toBeGreaterThan(-1);
    }
    expect(texte).toContain('Personne d’autre que vous ne voit vos objectifs.');
    const anglais = await lire('en', liste.default);
    for (const attendu of ['In 62 days', '8 full weeks to go', '10 km race', 'Followed by the lab', 'Yesterday']) {
      expect(anglais).toContain(attendu);
    }
  });

  it('dit ce que le coach voit, ou ne voit pas, selon l’accord du moment', async () => {
    etat.liste.coach = { voitLaCourse: false };
    expect(await lire('fr', liste.default)).toContain('Votre coach ne voit aucun de vos objectifs.');
    etat.liste.coach = { voitLaCourse: true };
    const html = await rendre('fr', liste.default);
    expect(html).toContain('Votre coach voit la course suivie par le laboratoire');
    expect(html).not.toContain('Personne d’autre');
    expect(liens(html)).toContain('/mon-espace/coaching');
    await rendre('en', liste.default);
  });
});

describe('fiche', () => {
  it('avant la course, dit quand le résultat pourra se noter, sans formulaire pour l’inventer', async () => {
    surLaFiche({ titre: 'Parc X 2027', note: 'Dossard 27', terrain: 'sentier' });
    const html = await rendre('fr', avecId(fiche));
    for (const attendu of ['Parc X 2027', 'Dans 62 jours', 'Dossard 27', 'Sentier', 'à partir du 2 mai 2027']) {
      expect(html).toContain(attendu);
    }
    expect(html).not.toContain('Enregistrer le résultat');
    expect(html).toContain('Abandonner l’objectif');
    await rendre('en', avecId(fiche));
  });

  it('la date venue, propose la seule course à pied de ce jour ; sans elle, invite à l’ajouter', async () => {
    surLaFiche({ date: '2027-02-28' }, { candidates: [course] });
    expect(await rendre('fr', avecId(fiche))).toMatch(/<option value="s1" selected="">[^<]*Matin · 10,05 km · 45:12/);
    surLaFiche({ date: '2027-02-28' });
    const html = await rendre('fr', avecId(fiche));
    expect(html).toContain('aucune course à pied à cette date');
    expect(liens(html)).toContain('/mon-espace/sorties/nouvelle');
    expect(html).toContain('Temps officiel');
    await rendre('en', avecId(fiche));
  });

  it.each([
    [{ resultatS: 2650, objectifS: 2700 }, null, ['44:10', 'Temps écrit par vous', 'avec 0:50 d’avance']],
    [{ sortieId: 's1' }, course, ['45:12', 'Temps lu dans votre sortie', '0:12 de plus', 'Voir la sortie « Matin »']],
    [{ sortieId: 's1' }, { ...course, distanceM: 9400 }, ['45:12', 'Votre sortie fait 9,4 km, l’objectif 10 km']],
    [{ distanceM: null, objectifS: null, nature: 'personnel', titre: 'But' }, null, ['Terminé, sans temps noté.']],
  ] as [Partial<Objectif>, SortieJournal | null, string[]][])(
    'terminé, dit le temps et sa source : %j',
    async (champs, sortie, attendus) => {
      surLaFiche({ date: '2027-02-28', etat: 'couru', ...champs }, { sortie, candidates: sortie ? [sortie] : [] });
      const html = await rendre('fr', avecId(fiche));
      for (const attendu of attendus) expect(html).toContain(attendu);
      expect(html).not.toContain('Abandonner l’objectif');
      expect(html).toContain('Retirer le résultat');
      await rendre('en', avecId(fiche));
    },
  );

  it('abandonné, il se reprend ; inconnu ou à une autre personne, il est introuvable', async () => {
    surLaFiche({ etat: 'abandonne' });
    const html = await rendre('fr', avecId(fiche));
    expect(html).toContain('Reprendre cet objectif');
    expect(html).not.toContain('Résultat');
    etat.fiche = null;
    await expect(rendre('fr', avecId(fiche))).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    await expect(rendre('fr', avecId(modifier))).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
  });
});

it('le formulaire repart de ce qui est gardé, et prévient quand un coach voit la course', async () => {
  surLaFiche({ distanceM: 12_500, terrain: 'route' }, { coachLaVoit: true, suiviParLeLaboratoire: true });
  const html = await rendre('fr', avecId(modifier));
  for (const attendu of ['value="12.5"', 'value="45:00"', '<option value="route" selected="">', 'Votre coach voit']) {
    expect(html).toContain(attendu);
  }
  await rendre('en', avecId(modifier));
  expect(await rendre('fr', nouveau.default)).toContain('<option value="America/Montreal" selected="">');
  await rendre('en', nouveau.default);
});

it('la carte de l’accueil montre la prochaine course, ou propose d’en ajouter une', async () => {
  const carte = (langue: Locale) => () => CarteProchaineCourse({ usagerId: 'membre', langue });
  expect(liens(await rendre('fr', carte('fr')))).toEqual(['/mon-espace/objectifs/nouveau']);
  etat.liste.objectifs = [objectif({ titre: 'Parc X 2027' })];
  const html = await rendre('fr', carte('fr'));
  expect(html).toContain('Dans 62 jours');
  expect(html).toContain('Temps visé · 45:00 · 4:30 /km');
  expect(liens(html)).toEqual(['/mon-espace/objectifs/o', '/mon-espace/objectifs']);
  await rendre('en', carte('en'));
});

describe('répétitions d’une course', () => {
  const page = avecId(fiche);
  const sortie: SortieRepetee = { id: 's1', titre: 'LONGUE-1', date: '2027-02-21', distanceM: 18_000, dureeS: 5400 };
  const repetition = (change: Partial<Repetition> = {}): Repetition => ({
    ...{ id: 'r1', version: 'v', sortie, allure: 'sansPassages', essais: ['allure', 'materiel'] },
    ...{ ravitaillement: 'EAU-1', bilan: '', ...change },
  });

  it('une course sans répétition le dit et propose une sortie ; un but personnel n’en parle pas', async () => {
    surLaFiche({});
    etat.repetees = { repetitions: [], candidates: [sortie] };
    const texte = await lire('fr', page);
    expect(texte).toContain('Aucune répétition notée pour cette course.');
    expect(texte).toContain('21 février 2027 · LONGUE-1 · 18 km');
    expect(await lire('en', page)).toContain('No rehearsal noted for this race.');
    etat.repetees = { repetitions: [], candidates: [] };
    expect(await lire('fr', page)).toContain('Votre journal n’a aucune course à pied à proposer');
    surLaFiche({ nature: 'personnel', titre: 'But X' });
    etat.repetees = null;
    expect(await lire('fr', page)).not.toMatch(/Répétitions|Noter une répétition/);
  });

  it.each([
    ['sansPassages', 'n’a pas de temps par kilomètre', 'has no time per kilometre'],
    ['sansTemps', 'Ajoutez un temps visé à cette course', 'Add a target time to this race'],
    [
      { tenus: 1, mesures: 18, viseeSKm: 270 },
      '1 kilomètre sur 18 à l’allure visée de 4:30 /km',
      '1 kilometre out of 18',
    ],
    [{ tenus: 6, mesures: 18, viseeSKm: 270 }, '6 kilomètres sur 18 à l’allure visée', '6 kilometres out of 18'],
  ] as const)('dit ce que la sortie permet de compter : %j', async (allure, francais, anglais) => {
    surLaFiche({});
    etat.repetees = { repetitions: [repetition({ allure })], candidates: [] };
    const texte = await lire('fr', page);
    for (const attendu of ['LONGUE-1', '18 km en 1:30:00, soit 5:00 /km', francais, 'Allure, Matériel', 'EAU-1']) {
      expect(texte).toContain(attendu);
    }
    expect(texte).not.toContain('À retenir');
    expect(await lire('en', page)).toContain(anglais);
    expect(liens(await rendre('fr', page))).toContain('/mon-espace/sorties/s1');
  });

  it('la page de la course donne ses stratégies, et ce qu’on y lit avant puis après', async () => {
    const strategie = (id: string, course: string) => ({
      strategie: { id, nom: `PLAN-${id}`, tempsS: 2700 },
      objectif: { id: course },
    });
    etat.repetees = { repetitions: [], candidates: [] };
    surLaFiche({});
    expect(await lire('fr', page)).not.toContain('Stratégies de cette course');
    etat.strategies = [strategie('1', 'o'), strategie('2', 'autre-course')];
    const html = await rendre('fr', page);
    expect(liens(html)).toContain('/mon-espace/performance/strategie/1');
    expect(textes(html).join(' | ')).toMatch(/à relire avant le départ.*PLAN-1/);
    expect(html).not.toContain('PLAN-2');
    surLaFiche({ etat: 'couru', resultatS: 2650 });
    expect(await lire('fr', page)).toContain('Chacune met le temps prévu à côté du temps réalisé');
    expect(await lire('en', page)).toContain('Each one puts the planned time beside the time you ran');
  });
});
