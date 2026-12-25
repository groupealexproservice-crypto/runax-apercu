/**
 * Performance Lab rendu par le serveur dans chaque langue, sur un vrai stockage JSON : ce que lit la personne, ce que lit
 * une personne sans accord ou sans sortie, et ce qui reste introuvable pour quelqu'un d'autre. Les données sont celles de
 * la démonstration (scripts/donnees-demonstration-lab.ts), à une date fixe.
 */
import { rmSync } from 'node:fs';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import { defautsDeStructure, fil, liens, textes, verifierAnglais } from '../partages/pages-rendues';
import { insererUsagers, usagerDeTest } from '../partages/stockages';

// Avant tout import : la configuration ne se lit qu'une fois.
const { dossier, etat } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const temporaire = mkdtempSync(join(tmpdir(), 'pages-lab-'));
  Object.assign(process.env, { RUNAX_DATA_DIR: temporaire, RUNAX_STOCKAGE: '' });
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-25T16:00:00Z') });
  return { dossier: temporaire, etat: { langue: 'fr' as Locale, usager: null as { id: string } | null } };
});
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/mon-espace/lab',
}));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => etat.usager,
  usagerConnecte: async () => etat.usager,
  exigerUsager: async (suite: string) => {
    if (etat.usager) return etat.usager;
    throw new Error(`connexion, puis ${suite}`);
  },
}));

const { stockageDe } = await import('@/lib/serveur/depots');
const { chargerLabDemonstration } = await import('../../scripts/donnees-demonstration-lab');
const { rapportsDe } = await import('@/lib/serveur/lab');
const { journalDe } = await import('@/lib/serveur/journal');
const { FournisseurLangue } = await import('@/components/i18n/Langue');
const profil = await import('@/app/mon-espace/lab/page');
const mesures = await import('@/app/mon-espace/lab/mesures/page');
const comparer = await import('@/app/mon-espace/lab/comparer/page');
const blocs = await import('@/app/mon-espace/lab/blocs/page');
const rapports = await import('@/app/mon-espace/lab/rapports/page');
const rapport = await import('@/app/mon-espace/lab/rapports/[id]/page');
const publique = await import('@/app/performance-lab/page');
const { CarteLabEspace } = await import('@/components/lab/CarteLabEspace');
const { GrapheLab } = await import('@/components/lab/GrapheLab');
const mesuresCsv = await import('@/app/mon-espace/lab/mesures/export/route');
const rapportCsv = await import('@/app/mon-espace/lab/rapports/[id]/export/route');

const AUJOURDHUI = '2026-12-25';
const params = <T extends Record<string, unknown>>(valeur: T) => Promise.resolve(valeur);
/** Une espace insécable se lit comme une espace : les attentes s'écrivent avec des espaces ordinaires. */
const html = (contenu: ReactNode) => {
  const page = renderToStaticMarkup(
    createElement(FournisseurLangue, { langue: etat.langue, langues: ['fr', 'en'] }, contenu),
  ).replace(/[\u00a0\u202f]/g, ' ');
  expect(defautsDeStructure(page)).toEqual([]);
  return page;
};
const lire = (page: string) => textes(page).join('\n');

let boucles: [string, string];
let bilan: string;

beforeAll(async () => {
  await insererUsagers(stockageDe(), usagerDeTest('ana'), usagerDeTest('bo'));
  await chargerLabDemonstration(
    'ana',
    { lundi: '2026-12-21', aujourdhui: AUJOURDHUI, fuseau: 'America/Montreal' },
    { stockage: stockageDe(), maintenant: new Date() },
  );
  const journal = (await journalDe('ana')).filter(({ titre }) => titre.startsWith('Boucle'));
  boucles = [journal.at(-1)?.id ?? '', journal[0]?.id ?? ''];
  bilan = (await rapportsDe('ana'))[0]?.id ?? '';
});
afterAll(() => {
  vi.useRealTimers();
  rmSync(dossier, { recursive: true, force: true });
});
beforeEach(() => {
  Object.assign(etat, { langue: 'fr', usager: { id: 'ana' } });
});

describe('profil de performance', () => {
  it('montre les meilleurs temps, la fourchette des autres distances et la dernière valeur de chaque nature', async () => {
    const page = html(await profil.default());
    const lu = lire(page);
    for (const attendu of [
      'Les estimations partent de votre meilleure performance récente : 10 km en 52:00, le 26 octobre 2026.',
      'entre 1:50:00 et 1:59:30',
      'entre 4:06:00 et 4:23:00',
      '53 bpm',
      'Avec un capteur, le 11 décembre 2026',
      '54 bpm',
      'Donnée par vous, le 27 novembre 2026',
      '44,5 ml/kg/min',
      '47 ml/kg/min',
    ]) {
      expect(lu).toContain(attendu);
    }
    // La nature se lit, elle ne se devine pas d'une forme : le mot suit chaque nombre.
    expect(lu).toMatch(/44,5 ml\/kg\/min\n\(mesurée\)/);
    expect(lu).toMatch(/47 ml\/kg\/min\n\(estimée\)/);
    expect(liens(page)).toEqual(expect.arrayContaining(['/mon-espace/lab/mesures', '/performance-lab#methodes']));
    // Personne n'est noté : ni score, ni forme en pour cent.
    expect(lu).not.toMatch(/score|\d+ ?\/ ?100\b/i);
  });

  it('sans sortie ni mesure, dit quoi faire et n’invente aucun nombre', async () => {
    etat.usager = { id: 'bo' };
    const lu = lire(html(await profil.default()));
    expect(lu).toContain('Vos mesures sont des données de santé : elles demandent votre accord.');
    expect(lu).not.toMatch(/\d+ bpm|ml\/kg|entre \d/);
    expect(lu).not.toContain('Touchez un point');
  });

  it('en anglais, aucun texte du site ne reste en français', async () => {
    etat.langue = 'en';
    for (const page of [await profil.default(), await blocs.default({ searchParams: params({}) })]) {
      verifierAnglais(html(page));
    }
    expect(lire(html(await profil.default()))).toContain('between 4:06:00 and 4:23:00');
  });
});

describe('mesures', () => {
  const ouvrir = async (recherche: Record<string, unknown> = {}) =>
    html(await mesures.default({ searchParams: params(recherche) }));

  it('sans accord, la page ne montre que le texte de l’accord : aucun champ de mesure', async () => {
    etat.usager = { id: 'bo' };
    const page = await ouvrir();
    expect(lire(page)).toContain('garde les mesures physiologiques que j’enregistre');
    expect(page).toMatch(/type="checkbox"/);
    expect(page).not.toMatch(/checked/);
    expect(page).not.toMatch(/name="valeur"/);
  });

  it('compare chaque valeur à la dernière prise de la même façon, et replie les plus anciennes', async () => {
    const page = await ouvrir();
    const lu = lire(page);
    // Entre les deux, une valeur donnée par la personne, qui ne se compare pas à celles du capteur.
    expect(lu).toContain('−3 bpm depuis le 13 novembre 2026');
    expect(lu).toContain('Aucune valeur plus ancienne n’est de même nature : rien à comparer.');
    expect(lu).toContain('3 valeurs plus anciennes');
    expect(lu).toContain('Laboratoire fictif');
    // Repères courts : ils tiennent sous le graphique d'un téléphone.
    expect(lu).toMatch(/2 oct\.\n30 oct\.\n27 nov\./);
    expect(liens(page)).toEqual(expect.arrayContaining(['#ajouter-titre', '/mon-espace/lab/mesures/export?langue=fr']));
  });

  it('corriger une mesure ouvre sa valeur ; celle d’une autre personne n’ouvre rien', async () => {
    const id = /corriger=([\w-]+)/.exec(await ouvrir())?.[1] ?? '';
    const correction = await ouvrir({ corriger: id });
    expect(lire(correction)).toContain('Corriger une mesure');
    expect(correction).toMatch(/name="valeur"[^>]*value="186"|value="186"[^>]*name="valeur"/);
    etat.usager = { id: 'bo' };
    expect(lire(await ouvrir({ corriger: id }))).not.toContain('Corriger une mesure');
    etat.langue = 'en';
    verifierAnglais(await ouvrir());
  });
});

describe('deux sorties, deux périodes', () => {
  const ouvrir = async (recherche: Record<string, unknown>) =>
    html(await comparer.default({ searchParams: params(recherche) }));

  it('dit si elles se comparent, ce que l’écart permet de conclure, et chaque chiffre des deux', async () => {
    const [a, b] = boucles;
    const lu = lire(await ouvrir({ a, b }));
    for (const attendu of [
      'Ces deux sorties se comparent.',
      'La plus récente est plus rapide, pour un effort semblable.',
      '5:53 /km\n5:42 /km\n−11 s/km',
      '18 °C\n14 °C\n−4 °C',
      '151 bpm\n147 bpm\n−4 bpm',
      'Même boucle, à trois semaines d’écart.',
    ]) {
      expect(lu).toContain(attendu);
    }
  });

  it('une sortie d’une autre personne est introuvable, sans rien en dire', async () => {
    etat.usager = { id: 'bo' };
    const lu = lire(await ouvrir({ a: boucles[0], b: boucles[1] }));
    expect(lu).not.toMatch(/Boucle|5:53|151/);
  });

  it('une période dont trop de séances sont sans effort noté n’a pas de charge', async () => {
    const page = html(
      await blocs.default({ searchParams: params({ debutA: '2026-10-05', debutB: '2026-10-26', semaines: '3' }) }),
    );
    const lu = lire(page);
    expect(lu).toContain('5 – 25 oct. 2026'.replace(' – ', '–'));
    expect(lu).toContain('Facile (1 à 4) : 47 min');
  });
});

describe('rapports', () => {
  it('se lit d’un bout à l’autre, avec ce sur quoi il repose', async () => {
    const page = html(await rapport.default({ params: params({ id: bilan }) }));
    const lu = lire(page);
    expect(fil(page).at(-1)).toBe('Bilan de démonstration');
    expect(lu).toContain('Du 26 octobre au 22 novembre 2026.');
    expect(lu).toContain('Il n’est ni un diagnostic ni un avis médical.');
    expect(liens(page)).toContain(`/mon-espace/lab/rapports/${bilan}/export?langue=fr`);
    expect(liens(html(await rapports.default({ searchParams: params({}) })))).toContain(
      `/mon-espace/lab/rapports/${bilan}`,
    );
  });

  it('celui d’une autre personne n’existe pas', async () => {
    etat.usager = { id: 'bo' };
    await expect(rapport.default({ params: params({ id: bilan }) })).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/);
  });
});

describe('fichiers', () => {
  const adresse = (chemin: string) => new Request(`https://essai.example.test/mon-espace/lab/${chemin}`);
  const bilanCsv = (langue: string) =>
    rapportCsv.GET(adresse(`rapports/${bilan}/export?langue=${langue}`), { params: params({ id: bilan }) });

  it('demandent un compte, ne se gardent pas en cache et portent un nom du site', async () => {
    const reponse = await mesuresCsv.GET(adresse('mesures/export?langue=fr'));
    expect(reponse.status).toBe(200);
    expect(reponse.headers.get('Cache-Control')).toBe('no-store');
    expect(reponse.headers.get('Content-Type')).toBe('text/csv; charset=utf-8');
    expect(reponse.headers.get('Content-Disposition')).toMatch(/^attachment; filename="[\w-]+\.csv"$/);
    expect(await reponse.text()).toContain('Fréquence cardiaque au repos;53;bpm;Mesurée');
    etat.usager = null;
    expect((await mesuresCsv.GET(adresse('mesures/export'))).status).toBe(401);
    expect((await bilanCsv('fr')).status).toBe(401);
  });

  it('suivent la langue de la page ; le rapport d’une autre personne n’existe pas', async () => {
    expect(await (await bilanCsv('fr')).text()).toContain('Temps estimé;');
    expect(await (await bilanCsv('en')).text()).toContain('Estimated time,');
    etat.usager = { id: 'bo' };
    const refus = await bilanCsv('fr');
    expect([refus.status, await refus.text()]).toEqual([404, '']);
  });
});

describe('page publique et tableau de bord', () => {
  it('chaque méthode cite ses études, et l’exemple se calcule comme dans le Lab', async () => {
    const page = html(await publique.default());
    expect(page).toContain('id="methodes"');
    expect(liens(page)).toEqual(expect.arrayContaining(['https://pmc.ncbi.nlm.nih.gov/articles/PMC5000509/']));
    // Le mot est écrit à côté de chaque point : le dessin ne porte rien à lui seul.
    expect(textes(page)).toEqual(expect.arrayContaining(['Mesurée', 'Déclarée', 'Estimée']));
    const lu = lire(page);
    expect(lu).toContain('10 km : 52:00, soit 5:12 /km');
    expect(lu).toContain('Marathon : entre 4:06:00 et 4:23:00, soit de 5:50 /km à 6:14 /km');
    expect(lu).toContain('Ouvrir mon Lab');
    etat.usager = null;
    expect(lire(html(await publique.default()))).toContain('Créer un compte');
    etat.langue = 'en';
    verifierAnglais(html(await publique.default()));
  });

  it('la carte du tableau de bord mène au Lab', () => {
    expect(liens(html(createElement(CarteLabEspace, { langue: 'fr' })))).toEqual(['/mon-espace/lab']);
  });
});

describe('graphique', () => {
  const axe = { min: 0, max: 10, reperes: [{ valeur: 5, texte: '5' }] };
  const point = (nature: 'mesuree' | 'estimee', y: number) => ({ x: 5, y, nature, texte: `${nature} ${y}` });
  const dessin = (points: ReturnType<typeof point>[]) =>
    html(
      createElement(GrapheLab, { titre: 'Essai', unite: 'u', axeX: axe, axeY: axe, series: [{ nom: 'S', points }] }),
    );

  it('range côte à côte deux points du même endroit : aucun ne cache l’autre', () => {
    const page = dessin([point('mesuree', 5), point('estimee', 5.1)]);
    expect(page).toContain('point-nature--mesuree" style="left:calc(50.00% + -8px)');
    expect(page).toContain('point-nature--estimee" style="left:calc(50.00% + 8px)');
    expect(dessin([point('mesuree', 5)])).toContain('point-nature--mesuree" style="left:50.00%');
  });

  it('se lit sans le voir : un curseur dit sa valeur, une liste donne toutes les autres', () => {
    const page = dessin([point('mesuree', 5), point('estimee', 5.1)]);
    expect(page).toMatch(/role="slider" tabindex="0" aria-label="Essai"/);
    expect(page).toContain('aria-valuetext="mesuree 5"');
    expect(textes(page)).toEqual(expect.arrayContaining(['mesuree 5', 'estimee 5.1']));
    expect(html(createElement(GrapheLab, { titre: 'Vide', unite: 'u', axeX: axe, axeY: axe, series: [] }))).toBe('');
  });
});
