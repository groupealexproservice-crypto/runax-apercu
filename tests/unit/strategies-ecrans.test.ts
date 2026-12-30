import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import type { Comparaison, PrevuRealise as Lue, RaisonTotal } from '@/lib/performance-lab/strategies-gardees';
import { textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Stratégies de course gardées, telles qu'elles se lisent dans chaque langue : garder un scénario, noter ses ravitaillements,
 * comparer le prévu au réalisé. Puis les gestes : la bonne page ensuite, la saisie rendue après un refus ou une panne. Le
 * compte et le stockage sont simulés ; les règles ont leur suite (tests/partages/strategies-course.ts).
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  appels: [] as unknown[][],
  erreur: null as Error | null,
}));
const serveur = vi.hoisted(() => (nom: string, reponse?: unknown) => async (...parametres: unknown[]) => {
  if (etat.erreur) throw etat.erreur;
  etat.appels.push([nom, ...parametres]);
  return reponse;
});
vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/serveur', async () => {
  const { cibleDuLien } = await vi.importActual<typeof import('@/lib/i18n/pages')>('@/lib/i18n/pages');
  return {
    langueDeLaRequete: async () => etat.langue,
    adresseDansLaLangue: async (href: string) => cibleDuLien(etat.langue, href).href,
  };
});
vi.mock('@/lib/serveur/vue', () => ({ exigerUsager: async () => ({ id: 'membre-test' }) }));
vi.mock('@/lib/serveur/strategies-course', () => ({
  garderStrategie: serveur('garder', 'strategie-test'),
  noterRavitaillements: serveur('noter'),
  renommerStrategie: serveur('renommer'),
  supprimerStrategie: serveur('supprimer'),
  strategieDe: async () => ({ strategie: { distanceM: 10_000 } }),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  redirect: (adresse: string) => {
    throw new Error(`redirection vers ${adresse}`);
  },
}));
const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { PrevuRealise } = await import('@/components/performance/StrategieCourse');
const { GarderStrategie, RavitaillementsStrategie, RenommerStrategie } =
  await import('@/components/performance/StrategiesGardees');
const gestes = await import('@/lib/actions/strategies-course');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');

const rendre = (langue: Locale, contenu: ReactNode) =>
  renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu));
/** Le texte lu, sans balise, une espace insécable comptant pour une espace. */
const lu = (html: string) => textes(html).join(' ').replace(/\s+/g, ' ');

beforeEach(() => Object.assign(etat, { langue: 'fr', appels: [], erreur: null }));

describe('ce qui se lit', () => {
  const complete: Lue = {
    ...{ totalS: 3055, ecartS: 55, source: 'saisie', raison: null },
    troncons: [
      { finM: 4000, distanceM: 4000, prevuS: { min: 1165, max: 1173 }, realiseS: 1220 },
      { finM: 10_000, distanceM: 6000, prevuS: { min: 1827, max: 1827 }, realiseS: 1840 },
    ],
  };
  const comparer = (langue: Locale, comparaison: Comparaison) =>
    rendre(langue, createElement(PrevuRealise, { comparaison, langue }));

  it.each([
    [
      'fr',
      ['Km 0 à 4 19:25 à 19:33 20:20', 'Km 4 à 10 30:27 30:40', 'À l’arrivée 50:00 50:55'],
      '0:55 de plus que le temps visé. Ces temps se comparent, sans dire pourquoi ils diffèrent.',
      'Les kilomètres sont ceux mesurés par la sortie, pas les bornes de la course.',
      'Après la course, notez votre résultat dans l’objectif.',
    ],
    [
      'en',
      ['Km 0 to 4 19:25 to 19:33 20:20', 'Km 4 to 10 30:27 30:40', 'At the finish 50:00 50:55'],
      '0:55 more than the goal time. These times are compared, without saying why they differ.',
      'The kilometres are those measured by the run, not the race markers.',
      'After the race, record your result in the goal.',
    ],
  ] as const)('le prévu à côté du réalisé, sans verdict (%s)', (langue, lignes, ecart, mesure, attente) => {
    const html = comparer(langue, complete);
    for (const texte of [...lignes, ecart, mesure]) expect(lu(html)).toContain(texte);
    expect(lu(comparer(langue, 'avant'))).toContain(attente);
    const autre = langue === 'fr' ? 'La distance de cet objectif a changé' : 'The distance of this goal has changed';
    expect(lu(comparer(langue, 'autreDistance'))).toContain(autre);
    const egal = lu(comparer(langue, { ...complete, ecartS: 0 }));
    expect(egal).toContain(langue === 'fr' ? 'Exactement le temps visé.' : 'Exactly the goal time.');
    const rapide = lu(comparer(langue, { ...complete, ecartS: -61 }));
    expect(rapide).toContain(langue === 'fr' ? '1:01 de moins que le temps visé.' : '1:01 less than the goal time.');
    if (langue === 'en') verifierAnglais(html);
  });

  it.each(['fr', 'en'] as const)('le total seul dit toujours pourquoi (%s)', (langue) => {
    const raisons: RaisonTotal[] = ['sansSortie', 'strava', 'distance', 'sansPassages', 'bornes'];
    const lues = raisons.map((raison) => {
      const html = comparer(langue, { ...complete, troncons: null, raison });
      const sans = comparer(langue, { ...complete, totalS: null, ecartS: null, troncons: null, raison });
      if (langue === 'en') [html, sans].forEach(verifierAnglais);
      expect(html.match(/<tr/g)).toHaveLength(2);
      expect(sans).not.toContain('<table');
      return [lu(html), lu(sans)];
    });
    const [total, aucun] = langue === 'fr' ? ['Seul le total', 'Aucun temps'] : ['Only the total', 'No time'];
    for (const [html, sans] of lues) {
      expect(html).toContain(total);
      expect(sans).toContain(aucun);
    }
    expect(new Set(lues.flat()).size).toBe(10);
  });

  it.each([
    ['fr', 'Nom du scénario', 'Course à venir', ['Lieu 1 (km)', 'Prévu 1', 'Pris 1', 'Lieu 3 (km)'], 'Renommer'],
    ['en', 'Scenario name', 'Upcoming race', ['Place 1 (km)', 'Planned 1', 'Taken 1', 'Place 3 (km)'], 'Rename'],
  ] as const)('garder, noter et renommer (%s)', (langue, nom, course, champs, renommer) => {
    const cible = { id: 'strategie-test', version: 'v1' };
    const html = [
      createElement(GarderStrategie, {
        saisie: { distance: '10', temps: '50:00' },
        courses: [{ valeur: 'course-test', libelle: '10 km' }],
      }),
      createElement(RavitaillementsStrategie, { cible, items: [{ lieu: '5', prevu: 'Eau', pris: '' }] }),
      createElement(RenommerStrategie, { cible, nom: 'Scénario' }),
    ].map((contenu) => rendre(langue, contenu));
    for (const texte of [nom, course]) expect(lu(html[0]!)).toContain(texte);
    expect(html[0]).toContain('type="hidden" name="temps" value="50:00"');
    // La ligne écrite, puis deux lignes vides.
    for (const texte of champs) expect(lu(html[1]!)).toContain(texte);
    expect(html[1]).not.toContain('name="lieu4"');
    expect(lu(html[2]!)).toContain(renommer);
    if (langue === 'en') html.forEach(verifierAnglais);
  });
});

describe('gestes', () => {
  const calcul = { distance: '10', temps: '50:00', terrain: 'route', fin1: '4', montee1: '20', monteeArrivee: '0' };
  const formulaire = (champs: Record<string, string>) => {
    const donnees = new FormData();
    for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
    return donnees;
  };
  const garder = (change: Record<string, string> = {}) =>
    gestes.garderMaStrategie({}, formulaire({ ...calcul, nom: 'Prudent', objectifId: 'course-test', ...change }));

  it('garder ouvre la page de la stratégie, supprimer revient au calcul, dans la langue de la page', async () => {
    const page = '/mon-espace/performance/strategie';
    await expect(garder()).rejects.toThrow(`redirection vers ${page}/strategie-test`);
    const troncons = [
      { distanceM: 4000, monteeM: 20 },
      { distanceM: 6000, monteeM: 0 },
    ];
    expect(etat.appels).toEqual([
      [
        ...['garder', 'membre-test'],
        {
          ...{ nom: 'Prudent', objectifId: 'course-test' },
          strategie: { distanceM: 10_000, tempsS: 3000, terrain: 'route', troncons },
        },
      ],
    ]);
    etat.langue = 'en';
    await expect(garder()).rejects.toThrow(`redirection vers /en${page}/strategie-test`);
    const supprimer = gestes.supprimerMaStrategie({}, formulaire({ id: 'strategie-test' }));
    await expect(supprimer).rejects.toThrow(new RegExp(`redirection vers /en${page}$`));
  });

  it('un refus et une panne rendent la saisie, sans page de réussite', async () => {
    // Le parcours envoyé est relu : une saisie changée après le calcul ne se garde pas.
    expect(await garder({ temps: '1:00' })).toEqual({
      message: 'Ces tronçons ne donnent aucune allure. Corrigez-les, puis calculez de nouveau.',
      valeurs: { nom: 'Prudent', objectifId: 'course-test' },
    });
    expect(etat.appels).toEqual([]);
    etat.langue = 'en';
    etat.erreur = ErreurMetier.traduite('raceStrategy.noRace');
    expect((await garder()).message).toBe('Choose an upcoming race from your goals.');
    etat.erreur = Object.assign(new Error('Stockage fictif arrêté'), { code: '08006' });
    const panne = await garder();
    expect(panne.reussi).toBeUndefined();
    expect(panne.valeurs).toEqual({ nom: 'Prudent', objectifId: 'course-test' });
    expect(panne.message).toBeTruthy();
  });

  it('les ravitaillements se corrigent champ par champ, puis s’enregistrent', async () => {
    const noter = (champs: Record<string, string>) =>
      gestes.noterMesRavitaillements({}, formulaire({ id: 'strategie-test', version: 'v1', ...champs }));
    const refus = await noter({ lieu1: '12', prevu1: 'Eau' });
    expect(refus.message).toBe(getT('fr')('forms.fixFields'));
    expect(refus.erreurs).toEqual({ lieu1: 'Cet endroit est après l’arrivée.' });
    expect(refus.valeurs).toMatchObject({ lieu1: '12', prevu1: 'Eau' });
    expect((await noter({ lieu1: '5', prevu1: 'a'.repeat(121) })).erreurs).toEqual({
      prevu1: 'Écrivez 120 caractères au plus.',
    });
    expect(etat.appels).toEqual([]);
    expect(await noter({ lieu1: '5', prevu1: 'Eau' })).toEqual({
      ...{ reussi: true, message: 'Ravitaillements enregistrés.' },
    });
    expect(etat.appels).toEqual([
      [
        ...['noter', 'membre-test', { id: 'strategie-test', version: 'v1' }],
        [{ placeM: 5000, prevu: 'Eau', pris: '' }],
      ],
    ]);
  });
});
