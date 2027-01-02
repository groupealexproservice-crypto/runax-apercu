import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  periodeDe,
  periodesDuJournal,
  recapAProposer,
  recapDe,
  type Periode,
  type SortieRecap,
} from '@/lib/domain/recap';
import type { Locale } from '@/lib/i18n/locales';
import type { RecapLu } from '@/lib/serveur/recap';
import { fil, liens, textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Récap rendu par le serveur dans chaque langue : liste, pages successives, période vide, comparaison impossible, et ce qui
 * part au navigateur pour l'image. Le calcul est celui de lib/domain/recap.ts ; la lecture du journal est simulée (règles
 * dans tests/partages/recap-serveur.ts).
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  connecte: true,
  journal: [] as SortieRecap[],
  challenges: [] as RecapLu['challenges'],
  horsImage: 0,
  aujourdhui: '2026-12-25',
}));

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));
vi.mock('@/lib/serveur/vue', () => ({
  exigerUsager: async (suite: string) => {
    if (etat.connecte) return { id: 'ana', pseudo: 'test-ana' };
    throw new Error(`connexion, puis ${suite}`);
  },
}));
vi.mock('@/lib/serveur/recap', () => ({
  lirePeriodes: async () => periodesDuJournal(etat.journal, etat.aujourdhui),
  lireRecapPropose: async () => {
    const cle = recapAProposer(etat.journal, etat.aujourdhui)?.cle;
    const annees = periodesDuJournal(etat.journal, etat.aujourdhui);
    return annees.flatMap((annee) => [annee, ...annee.mois]).find(({ periode }) => periode.cle === cle) ?? null;
  },
  lireRecap: async (_usagerId: string, cle: string): Promise<RecapLu | null> => {
    const periode = periodeDe(cle);
    const recap = periode && recapDe(etat.journal, periode, etat.aujourdhui);
    if (!recap) return null;
    const partageable = recapDe(etat.horsImage > 0 ? [] : etat.journal, periode, etat.aujourdhui);
    return partageable && { recap, partageable, horsImage: etat.horsImage, challenges: etat.challenges };
  },
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { pagesDuRecap } = await import('@/components/recap/PagesDuRecap');
const { CarteRecapEspace } = await import('@/components/recap/CarteRecapEspace');
const liste = await import('@/app/mon-espace/recap/page');
const recap = await import('@/app/mon-espace/recap/[periode]/page');

const sortie = (date: string, km: number, champs: Partial<SortieRecap> = {}): SortieRecap => ({
  id: `s-${date}-${km}`,
  date,
  titre: 'Boucle du parc',
  sport: 'course',
  distanceM: km * 1000,
  dureeS: km * 360,
  allure: '6:00 /km',
  deniveleM: null,
  doublonDe: null,
  ...champs,
});
const JOURNAL = [
  ...['2026-01-06', '2026-10-06', '2026-10-13', '2026-10-20', '2026-11-10'].map((d) => sortie(d, 5)),
  sortie('2026-12-01', 5, { deniveleM: 1040 }),
  sortie('2026-12-08', 6),
  sortie('2026-12-15', 10.4),
  sortie('2026-12-16', 4, { sport: 'marche', dureeS: 5400 }),
];

async function rendre(langue: Locale, page: () => Promise<ReactNode> | ReactNode): Promise<string> {
  etat.langue = langue;
  const contenu = await page();
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu)).replace(
    /[\u00a0\u202f]/g,
    ' ',
  );
}
const ouvrir = (cle: string, page?: string, langue: Locale = 'fr') =>
  rendre(langue, () =>
    recap.default({ params: Promise.resolve({ periode: cle }), searchParams: Promise.resolve({ page }) }),
  );
const dit = (html: string) => textes(html).join(' ').replace(/\s+/g, ' ');
const titre = (html: string) => /<h2 id="recap-page">([^<]*)/.exec(html)?.[1];

beforeEach(() => {
  Object.assign(etat, {
    langue: 'fr',
    connecte: true,
    journal: JOURNAL,
    challenges: [],
    horsImage: 0,
    aujourdhui: '2026-12-25',
  });
});

describe('liste des récaps', () => {
  it('une ligne par mois couru, sous son année', async () => {
    const html = await rendre('fr', liste.default);
    expect(fil(html)).toEqual(['Accueil', 'Mon espace', 'Récaps']);
    expect(liens(html)).toEqual([
      '/',
      '/mon-espace',
      '/mon-espace/recap/2026',
      '/mon-espace/recap/2026-12',
      '/mon-espace/recap/2026-11',
      '/mon-espace/recap/2026-10',
      '/mon-espace/recap/2026-01',
    ]);
    expect(dit(html)).toContain('Année 2026 46,4 km en 8 sorties Décembre 2026 21,4 km en 3 sorties');
    verifierAnglais(await rendre('en', liste.default));
  });

  it('sans course, elle dit comment en ajouter une', async () => {
    etat.journal = [];
    const html = await rendre('fr', liste.default);
    expect(dit(html)).toContain('Aucune course dans votre journal.');
    expect(liens(html)).toEqual(expect.arrayContaining(['/mon-espace/sorties/nouvelle', '/outils/import']));
  });

  it('sans compte, la connexion ramène ici', async () => {
    etat.connecte = false;
    await expect(rendre('fr', liste.default)).rejects.toThrow('connexion, puis /mon-espace/recap');
    await expect(ouvrir('2026-12')).rejects.toThrow('connexion, puis /mon-espace/recap/2026-12');
  });
});

describe('carte de Mon espace', () => {
  const carte = (langue: Locale) =>
    rendre(langue, async () => CarteRecapEspace({ usagerId: 'ana', langue }) as Promise<ReactNode>);

  it('ouvre le récap du moment ; sans course, elle n’existe pas', async () => {
    const html = await carte('fr');
    expect(textes(html)).toEqual(['Récap', 'Décembre 2026 : 21,4 km en 3 sorties.', 'Ouvrir le récap']);
    expect(liens(html)).toEqual(['/mon-espace/recap/2026-12']);
    etat.aujourdhui = '2026-12-03';
    expect(liens(await carte('fr'))).toEqual(['/mon-espace/recap/2026-11']);
    verifierAnglais(await carte('en'));
    etat.journal = [];
    expect(await carte('fr')).toBe('');
  });
});

describe('pages d’un récap', () => {
  it('la première dit le total, ce qui a été mesuré, et ce qui n’y compte pas', async () => {
    const html = await ouvrir('2026-12');
    expect(html).toContain('<h1>Décembre 2026</h1>');
    const texte = dit(html);
    expect(texte).toContain('Jusqu’au 25 décembre 2026. Il suit votre journal');
    expect(texte).toContain('21,4 km 3 sorties de course à pied 2 h 08 de course');
    expect(texte).toContain('1 040 m de dénivelé, mesurés sur 1 sortie');
    expect(texte).toContain('La plus longue : 10,4 km , le 15 décembre 2026');
    expect(texte).toContain('À part, 1 autre activité : 1 h 30.');
    expect(liens(html)).toContain('/mon-espace/sorties/s-2026-12-15-10.4');
    // Aucune allure : elle mélangerait des séances sans rapport.
    expect(texte).not.toContain('/km');
  });

  it('une seule sortie : sa distance se lit une fois, et sa date y mène', async () => {
    etat.journal = [sortie('2026-12-01', 5)];
    const html = await ouvrir('2026-12');
    const texte = dit(html);
    expect(texte.match(/5 km/g)).toHaveLength(1);
    expect(texte).toContain('Courue le 1er décembre 2026');
    expect(liens(html)).toContain('/mon-espace/sorties/s-2026-12-01-5');
    verifierAnglais(await ouvrir('2026-12', undefined, 'en'));
  });

  it('chaque page mène à la suivante et à la précédente ; une adresse fausse ramène à la première', async () => {
    const navigation = async (page?: string) => {
      const html = await ouvrir('2026-12', page);
      const nav = /<nav class="recap__nav"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
      return [titre(html), textes(nav).slice(1).join(' '), liens(nav)];
    };
    const racine = '/mon-espace/recap/2026-12';
    expect(await navigation()).toEqual(['En tout', 'Page 1 sur 6 Suivant', [`${racine}?page=2`]]);
    expect(await navigation('2')).toEqual([
      'Vos jours',
      'Précédent Page 2 sur 6 Suivant',
      [racine, `${racine}?page=3`],
    ]);
    expect(await navigation('6')).toEqual(['Votre image', 'Précédent Page 6 sur 6', [`${racine}?page=5`]]);
    for (const fausse of ['0', '7', '-1', '1.5', 'deux', '']) {
      expect((await navigation(fausse))[0], fausse).toBe('En tout');
    }
  });

  it('les jours se lisent sur sept couloirs, et en toutes lettres', async () => {
    const html = await ouvrir('2026-12', '2');
    expect(textes(html)).toContain('3 jours de course : 1er, 8 et 15 décembre.');
    expect(html.match(/couloirs__jour--couru/g)).toHaveLength(3);
    // Du 1er au 25, moins trois jours courus ; les six derniers jours attendent.
    expect(html.match(/couloirs__jour--repos/g)).toHaveLength(22);
    expect(html.match(/couloirs__jour--attente/g)).toHaveLength(6);
    const texte = dit(html);
    expect(texte).toContain('3 semaines sur 3 avec au moins une course');
    expect(texte).toContain('La semaine en cours compte dès qu’une course y est.');
    const annee = await ouvrir('2026', '2');
    expect(textes(annee)).toContain('8 jours de course.');
    expect(textes(annee).join('')).toContain('JFMAMJJASOND');
  });

  it('un mois se lit par semaines, une année par mois', async () => {
    const mois = dit(await ouvrir('2026-12', '3'));
    expect(mois).toContain('Semaine par semaine Du 1er au 6 décembre 5 km 1 sortie Du 7 au 13 décembre 6 km 1 sortie');
    expect(mois).toContain('Du 28 au 31 décembre À venir');
    const annee = dit(await ouvrir('2026', '3'));
    expect(annee).toContain('Mois par mois Janvier 5 km 1 sortie Février 0 km 0 sortie');
    expect(annee).toContain('Décembre 21,4 km 3 sorties');
  });

  it('un journal commencé en cours d’année le dit, et ne compte pas zéro avant', async () => {
    etat.journal = [sortie('2026-11-12', 5), sortie('2026-12-08', 6)];
    expect(dit(await ouvrir('2026'))).toContain('Compté depuis le 12 novembre 2026, premier jour de votre journal.');
    expect(dit(await ouvrir('2026', '3'))).toContain('Octobre Avant votre journal Novembre 5 km 1 sortie');
    verifierAnglais(await ouvrir('2026', '3', 'en'));
    etat.journal = JOURNAL;
    expect(dit(await ouvrir('2026-12'))).not.toContain('Compté depuis');
  });

  it('les repères sont des faits du journal et des semaines validées ; sans repère, la page n’existe pas', async () => {
    etat.challenges = [{ slug: 'hiver', titreFr: 'Hiver ensemble', titreEn: 'Winter together', semaines: 2 }];
    const html = await ouvrir('2026-12', '4');
    expect(titre(html)).toBe('Vos repères');
    expect(dit(html)).toContain(
      'Au moins une course chaque semaine, 3 semaines de suite. ' +
        'Première course d’au moins 10 km dans votre journal, le 15 décembre 2026. ' +
        'Hiver ensemble : 2 semaines validées.',
    );
    etat.challenges = [];
    etat.journal = [sortie('2026-01-06', 5), sortie('2026-12-01', 5)];
    const pages = async () => titre(await ouvrir('2026-12', '4'));
    expect(await pages()).toBe('À côté de novembre 2026');
  });

  it('la comparaison met côte à côte les mêmes jours, sans juger ; sinon elle dit pourquoi elle attend', async () => {
    const html = await ouvrir('2026-12', '5');
    expect(titre(html)).toBe('À côté de novembre 2026');
    expect(dit(html)).toContain(
      'Du 1er au 25 décembre 2026 Du 1er au 25 novembre 2026 Kilomètres 21,4 5 Sorties 3 1 Jours de course 3 1 ' +
        'Temps de course 2 h 08 30 min',
    );
    expect(dit(html)).toContain('Un mois plus léger peut être un bon mois.');
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Du 1er au 25 décembre 2026 — Du 1er au 25 novembre 2026"');
    expect(html).not.toContain('aria-label="À côté de novembre 2026"');
    expect(html.match(/aria-labelledby="recap-page"/g)).toHaveLength(1);
    const annee = dit(await ouvrir('2026', '5'));
    expect(annee).toContain('Votre journal commence le 6 janvier 2026. La comparaison viendra');
    expect(annee).not.toContain('Kilomètres');
  });

  it('l’image s’ouvre sans nom ni repère, et ses cases disent ce qu’elle montre', async () => {
    const html = await ouvrir('2026-12', '6');
    const apercu = textes(html).find((texte) => texte.startsWith('Aperçu de l’image.'));
    expect(apercu).toBe(
      'Aperçu de l’image. Décembre 2026. Jusqu’au 25 décembre 2026. 21,4 km. 3 sorties de course à pied. ' +
        'Semaine par semaine (la plus longue, du 14 au 20 décembre).',
    );
    const cases = [...html.matchAll(/<input id="image-(\w+)"[^>]*?( checked="")?\/>/g)].map(([, nom, coche]) => [
      nom,
      Boolean(coche),
    ]);
    expect(cases).toEqual([
      ['km', true],
      ['sorties', true],
      ['barres', true],
      ['temps', false],
      ['reperes', false],
      ['pseudo', false],
    ]);
    expect(dit(html)).toContain('rien n’est envoyé');
  });

  it('une période où tout vient de Strava n’a pas d’image', async () => {
    etat.horsImage = 3;
    const html = await ouvrir('2026-12', '6');
    expect(dit(html)).toContain('Elles ne se partagent pas : il n’y a pas d’image.');
    expect(html).not.toContain('<canvas');
  });

  it('une période sans course le dit, sans page vide ; une période à venir est introuvable', async () => {
    const html = await ouvrir('2026-09');
    expect(dit(html)).toContain('Aucune course en septembre 2026.');
    expect(html).not.toContain('recap__nav');
    expect(liens(html)).toContain('/mon-espace/recap');
    await expect(ouvrir('2027-01')).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    await expect(ouvrir('n-importe-quoi')).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
  });

  it('en anglais, chaque page est entière', async () => {
    etat.challenges = [{ slug: 'hiver', titreFr: 'Hiver ensemble', titreEn: 'Winter together', semaines: 1 }];
    for (const cle of ['2026-12', '2026', '2026-09']) {
      for (const page of ['1', '2', '3', '4', '5', '6']) verifierAnglais(await ouvrir(cle, page, 'en'));
    }
    const html = await ouvrir('2026-12', '4', 'en');
    expect(dit(html)).toContain('First run of at least 10 km in your log, on December 15, 2026.');
    expect(dit(html)).toContain('Winter together: 1 week completed.');
    expect(await recap.generateMetadata({ params: Promise.resolve({ periode: '2026-12' }) })).toMatchObject({
      title: 'Run recap, December 2026',
      robots: { index: false },
    });
  });

  it('nomme ses pages dans l’ordre', async () => {
    const lu = recapDe(JOURNAL, periodeDe('2026-12') as Periode, '2026-12-25');
    if (!lu) throw new Error('Récap attendu.');
    expect(pagesDuRecap({ recap: lu, partageable: lu, horsImage: 0, challenges: [] })).toEqual([
      'total',
      'jours',
      'barres',
      'reperes',
      'comparaison',
      'image',
    ]);
  });
});
