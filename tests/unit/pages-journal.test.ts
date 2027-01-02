import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import type { SortieJournal } from '@/lib/serveur/journal';
import { liens, textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Journal de Mon espace, rendu par le serveur dans chaque langue : la nature d'une sortie, l'heure de départ, la même
 * sortie venue de deux sources, et des totaux qui ne comptent que la course. Le compte, la langue et le journal sont
 * simulés ; la règle du comptage est dans tests/unit/comptage.test.ts.
 */
const etat = vi.hoisted(() => ({ langue: 'fr' as Locale, journal: [] as SortieJournal[], proprietaire: true }));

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
vi.mock('@/lib/serveur/vue', () => ({
  exigerUsager: async () => ({ id: 'membre', estAdmin: false }),
  usagerCourant: async () => ({ id: 'membre', estAdmin: false }),
}));
vi.mock('@/lib/serveur/limitation', () => ({ autoriser: async () => true }));
vi.mock('@/lib/serveur/equipement', () => ({
  equipementDe: async () => ({ chaussures: [], sansPaire: [], paireDe: {} }),
}));
vi.mock('@/lib/serveur/objectifs', () => ({
  objectifsDeLaSortie: async () => ({ conclus: [], possibles: [] }),
}));
vi.mock('@/lib/serveur/journal', () => ({
  journalDe: async () => etat.journal,
  sortieDeJournal: async (_usagerId: string, id: string) => etat.journal.find((s) => s.id === id) ?? null,
  sortiePourLecteur: async (_lecteur: unknown, id: string) => {
    const sortie = etat.journal.find((s) => s.id === id);
    return sortie ? { sortie, proprietaire: etat.proprietaire } : null;
  },
}));
vi.mock('@/lib/serveur/suivi', () => ({ profilCoureurDe: async () => ({ volumeHebdoMin: 120 }) }));
vi.mock('@/lib/serveur/coaching', () => ({
  coachingDeAthlete: async () => ({ propositions: [], actifs: [] }),
}));
vi.mock('@/lib/actions/performance-lab', () => ({
  retirerSaisieAthlete: async () => ({}),
  enregistrerPrevuAthlete: async () => ({}),
  enregistrerCourseAthlete: async () => ({}),
  enregistrerTestAthlete: async () => ({}),
  enregistrerSelectionAthlete: async () => ({}),
}));
vi.mock('@/lib/serveur/performance-lab', () => ({
  lireVuePerformanceDe: async () => ({
    aujourdhui: AUJOURDHUI,
    sorties: etat.journal,
    atelier: { prevus: [], course: null, tests: [], selection: [] },
    lab: {
      version: 1,
      etat: 'vide',
      semaine: { debut: '2026-12-21', fin: '2026-12-26', metres: 0, precedentMetres: null },
      seances: [],
      course: null,
      avisCoach: null,
    },
    moteurs: {
      version: 1,
      methodes: [],
      prediction: {
        methodeId: 'riegel-1981',
        distanceCibleM: 10_000,
        estimeS: null,
        basS: null,
        hautS: null,
        confiance: 'insuffisante',
        hypotheses: '',
        nature: 'estimation',
      },
      signaux: [],
      athlete: {
        nature: 'statistique',
        discipline: null,
        objectif: null,
        versionProfil: null,
        seancesJournal: 0,
        metresConnus: 0,
        dernierTestValide: null,
      },
      hub: {
        uniteDistance: 'm',
        uniteDuree: 's',
        fuseau: 'America/Montreal',
        seances: 0,
        doublons: 0,
        sources: { saisie: 0, fichier: 0, autre: 0 },
      },
    },
  }),
}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const fiche = await import('@/app/mon-espace/sorties/[id]/page');
const liste = await import('@/app/mon-espace/sorties/page');
const modifier = await import('@/app/mon-espace/sorties/[id]/modifier/page');
const performance = await import('@/app/mon-espace/performance/page');

async function rendre(langue: Locale, page: () => Promise<ReactNode>): Promise<string> {
  etat.langue = langue;
  const contenu = await page();
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu)).replace(
    /[\u00a0\u202f]/g,
    ' ',
  );
}
const ouvrir = (id: string) => () => fiche.default({ params: Promise.resolve({ id }) });

/** 10 h à Montréal, le 1er janvier 2027 : les totaux « Aujourd’hui » restent ceux de ce jour. */
const AUJOURDHUI = '2027-01-01';
beforeAll(() => void vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] }));
afterAll(() => void vi.useRealTimers());

function sortie(id: string, champs: Partial<SortieJournal> = {}): SortieJournal {
  return {
    id,
    date: AUJOURDHUI,
    type: 'facile',
    typeLibelle: 'Sortie facile',
    sport: 'course',
    terrain: null,
    debutLe: null,
    fuseau: null,
    distincte: false,
    titre: `Essai ${id}`,
    distanceM: 5000,
    dureeS: 1800,
    deniveleM: null,
    notes: '',
    fcMoyenne: null,
    fcMax: null,
    cadenceMoyenne: null,
    tours: null,
    passages: null,
    ressenti: '',
    rpe: null,
    effortDe: null,
    traceGps: null,
    traceMasquee: false,
    charge: null,
    origine: 'saisie',
    partage: 'prive',
    partageLe: null,
    masquee: false,
    allure: '6:00 /km',
    vitesseKmh: 10,
    nbBravos: 0,
    nbCommentaires: 0,
    doublonDe: null,
    ...champs,
  };
}

beforeEach(() => {
  etat.langue = 'fr';
  etat.journal = [];
  etat.proprietaire = true;
});

describe('nature d’une sortie', () => {
  it('l’activité, le terrain et l’heure de départ se lisent, dans le fuseau de l’appareil', async () => {
    etat.journal = [
      sortie('s1', {
        terrain: 'sentier',
        origine: 'fichier',
        debutLe: '2026-12-24T07:31:00.000Z',
        fuseau: 'Europe/Paris',
      }),
    ];
    const francais = textes(await rendre('fr', ouvrir('s1')));
    expect(francais).toContain('Course à pied, sentier. Départ à 08 h 31 (heure de Paris).');
    const anglais = await rendre('en', ouvrir('s1'));
    expect(textes(anglais)).toContain('Running, trail. Started at 8:31 a.m. (Paris time).');
    verifierAnglais(anglais.replaceAll('Essai s1', ''));
  });

  it('sans fuseau connu, l’heure est donnée à Montréal, et le dit', async () => {
    etat.journal = [sortie('s1', { debutLe: '2026-12-24T12:00:00.000Z' })];
    expect(textes(await rendre('fr', ouvrir('s1')))).toContain('Course à pied. Départ à 07 h 00 (heure de Montréal).');
  });

  it('corriger une marche garde son activité et son terrain : la page ne la change pas en course', async () => {
    etat.journal = [sortie('s1', { sport: 'marche', terrain: 'sentier' })];
    const html = await rendre('fr', () => modifier.default({ params: Promise.resolve({ id: 's1' }) }));
    const choix = (nom: string) =>
      new RegExp(`<select[^>]*name="${nom}".*?</select>`, 's').exec(html)?.[0].match(/value="([^"]*)" selected/)?.[1];
    expect([choix('sport'), choix('terrain')]).toEqual(['marche', 'sentier']);
  });

  it('une marche ou un vélo ne passe pas pour une course, sur la fiche comme sur la carte', async () => {
    etat.journal = [sortie('s1', { sport: 'autre', type: 'autre' }), sortie('s2', { sport: 'marche', type: 'longue' })];
    expect(textes(await rendre('fr', ouvrir('s1')))).toContain('Autre activité');
    const cartes = textes(await rendre('fr', liste.default));
    expect(cartes).toContain('Autre activité ·');
    expect(cartes).toContain('Marche, sortie longue ·');
  });

  it.each([
    [{ origine: 'direct' as const }, 'Origine : suivi en direct.'],
    [{ origine: 'fichier' as const }, 'Origine : fichier de montre importé.'],
    [{ origine: 'connecteur' as const }, 'Origine : service connecté à votre compte.'],
    [{ origine: 'saisie' as const }, 'Origine : saisie à la main.'],
  ])('l’origine est dite : %o', async (champs, texte) => {
    etat.journal = [sortie('s1', champs)];
    expect(textes(await rendre('fr', ouvrir('s1')))).toContain(texte);
  });
});

describe('la même sortie venue de deux sources', () => {
  beforeEach(() => {
    etat.journal = [sortie('montre', { origine: 'fichier' }), sortie('main', { doublonDe: 'montre' })];
  });

  it('chaque fiche nomme l’autre et propose de répondre que ce sont deux sorties', async () => {
    const repetition = await rendre('fr', ouvrir('main'));
    expect(textes(repetition).join(' ')).toContain('Cette sortie répète sans doute Essai montre .');
    expect(liens(repetition)).toContain('/mon-espace/sorties/montre');
    const gardee = await rendre('fr', ouvrir('montre'));
    expect(textes(gardee).join(' ')).toContain('Essai main répète sans doute cette sortie.');
    expect(liens(gardee)).toContain('/mon-espace/sorties/main');
    // Le bouton parle toujours de la sortie laissée de côté, quelle que soit la fiche ouverte.
    for (const html of [repetition, gardee]) {
      expect(html).toMatch(
        /<input type="hidden" name="sortieId" value="main"\/><input[^>]*name="distincte" value="oui"\/>/,
      );
      expect(textes(html)).toContain('Ce sont deux sorties différentes');
    }
    const anglais = await rendre('en', ouvrir('main'));
    expect(textes(anglais)).toContain('These are two different runs');
    verifierAnglais(anglais.replaceAll(/Essai (montre|main)/g, ''));
  });

  it('la réponse gardée se lit et se reprend', async () => {
    etat.journal = [sortie('montre', { origine: 'fichier' }), sortie('main', { distincte: true })];
    const html = await rendre('fr', ouvrir('main'));
    expect(textes(html)).toContain('Vous avez dit que cette sortie n’en répète pas une autre : elle compte à part.');
    expect(html).toMatch(/name="distincte" value="non"/);
    expect(await rendre('fr', ouvrir('montre'))).not.toContain('name="distincte"');
  });

  it('un coach ne voit ni la question ni l’autre sortie', async () => {
    etat.proprietaire = false;
    const html = await rendre('fr', ouvrir('main'));
    expect(html).not.toContain('Essai montre');
    expect(html).not.toContain('name="distincte"');
  });

  it('la fiche gardée dit d’où vient un effort noté sur l’autre, et y mène ; sans effort repris, rien', async () => {
    const [montre, main] = [sortie('montre', { origine: 'fichier' }), sortie('main', { doublonDe: 'montre', rpe: 7 })];
    etat.journal = [{ ...montre, rpe: 7, charge: 210, effortDe: 'main' }, main];
    const phrases = {
      fr: ['Effort ressenti : noté sur l’autre enregistrement de cette sortie .', 'Pour en noter un autre ici'],
      en: ['Perceived effort: rated on the other record of this run .', 'To rate it differently here'],
    } as const;
    for (const langue of ['fr', 'en'] as const) {
      const [origine, geste] = phrases[langue];
      etat.proprietaire = true;
      const sienne = await rendre(langue, ouvrir('montre'));
      expect(textes(sienne).join(' ')).toContain(origine);
      expect(textes(sienne).join(' ')).toContain(geste);
      expect(sienne).toContain('7/10');
      // Son coach lit la même origine, sans l'invitation à modifier.
      etat.proprietaire = false;
      const lue = await rendre(langue, ouvrir('montre'));
      expect(textes(lue).join(' ')).toContain(origine);
      expect(textes(lue).join(' ')).not.toContain(geste);
      expect(liens(lue).some((lien) => lien.endsWith('/mon-espace/sorties/main'))).toBe(true);
      etat.proprietaire = true;
      expect(textes(await rendre(langue, ouvrir('main'))).join(' ')).not.toContain(origine);
    }
    verifierAnglais((await rendre('en', ouvrir('montre'))).replaceAll(/Essai (montre|main)/g, ''));
  });

  it('la carte du journal le dit aussi', async () => {
    const html = await rendre('fr', liste.default);
    expect(textes(html).filter((texte) => texte === 'Répète une autre sortie : comptée une fois')).toHaveLength(1);
  });
});

describe('totaux', () => {
  it('Performance : les kilomètres et les records viennent des courses, comptées une fois', async () => {
    etat.journal = [
      sortie('course', { rpe: 5 }),
      sortie('bis', { rpe: 5, doublonDe: 'course' }),
      sortie('velo', { sport: 'autre', type: 'autre', distanceM: 42_195, dureeS: 5400, rpe: 6 }),
    ];
    const ouvrirPerformance = (periode?: string) => () =>
      performance.default({ searchParams: Promise.resolve(periode ? { periode } : {}) });
    expect(textes(await rendre('fr', ouvrirPerformance('jour')))).toContain(
      'Aujourd’hui : 2 sorties, 5 km, 120 min. Ces totaux viennent uniquement du journal.',
    );
    const lus = textes(await rendre('fr', ouvrirPerformance()));
    expect(lus).toContain('Distance sur 7 jours : 5 km. Sur 28 jours : 5 km.');
    expect(lus).toContain('Volume déclaré : 120 min. Courses des 7 derniers jours : 30 min (−90 min).');
    expect(lus).toContain('Plus longue distance : 5 km, Essai course');
    expect(lus).toContain('Marathon : aucune course entre la distance et 2 % de plus');
    expect(lus).toContain('Autre · 1 séance · 0 km');
    expect(lus.join(' ')).toContain('Les kilomètres, les allures et les records viennent de vos courses à pied.');
    expect(lus).toContain('Laboratoire de performance');
    expect(lus).toContain('Saisir le laboratoire');
    expect(lus.join(' ')).toContain('Aucun signal ne remplace un avis médical.');
    expect(lus.join(' ')).toMatch(/Charge des 7 derniers jours/);
    const anglais = await rendre('en', ouvrirPerformance());
    verifierAnglais(anglais);
    expect(textes(anglais)).toContain('Performance lab');
  });

  it('Performance : une charge partielle ou indisponible n’est pas affichée comme un zéro', async () => {
    etat.journal = [
      sortie('notee', { rpe: 5, distanceM: 5000, dureeS: 1800 }),
      sortie('sans-rpe', { rpe: null, distanceM: 4000, dureeS: 1500 }),
    ];
    const html = await rendre('fr', () => performance.default({ searchParams: Promise.resolve({}) }));
    const lus = textes(html).join(' ');
    expect(lus).toContain('charge partielle connue');
    expect(lus).not.toMatch(/Charge des 7 derniers jours : 0\./);
    const anglais = await rendre('en', () => performance.default({ searchParams: Promise.resolve({}) }));
    expect(textes(anglais).join(' ')).toContain('known partial load');
  });
});
