import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Repartition } from '@/components/performance/StrategieCourse';
import { renvoiPagePrivee, suiteSure } from '@/lib/domain/comptes';
import { formaterTemps } from '@/lib/domain/temps';
import {
  adresseStrategie,
  lireStrategie,
  repartirTemps,
  TERRAINS_STRATEGIE,
  type Plage,
  type Troncon,
} from '@/lib/performance-lab/strategie';

/**
 * Valeurs attendues calculées hors du code, en fractions exactes : docs/science/strategie-de-course.md. Elles prouvent
 * que le code applique la formule écrite, pas que la formule convient à une personne ou à un parcours.
 */
const PARCOURS: Troncon[] = [
  { distanceM: 4000, monteeM: 20 },
  { distanceM: 2000, monteeM: 100 },
  { distanceM: 4000, monteeM: 0 },
];
const enTexte = ({ min, max }: Plage) => `${formaterTemps(min)} à ${formaterTemps(max)}`;
const lignes = (troncons: readonly Troncon[], tempsS: number, terrain: 'route' | 'montagne') =>
  repartirTemps(troncons, tempsS, terrain).troncons.map(
    ({ allureSKm, cumulS }) => `${enTexte(allureSKm)} | ${enTexte(cumulS)}`,
  );

describe('temps visé réparti selon la montée', () => {
  it('retrouve l’exemple du document : 10 km en 50:00, 120 m de montée', () => {
    expect(lignes(PARCOURS, 3000, 'route')).toEqual([
      '4:51 à 4:53 | 19:25 à 19:33',
      '5:36 à 5:48 | 30:46 à 31:00',
      '4:45 à 4:49 | 50:00 à 50:00',
    ]);
    expect(lignes(PARCOURS, 3000, 'montagne')).toEqual([
      '4:41 à 4:45 | 18:45 à 18:59',
      '6:23 à 6:42 | 31:45 à 32:09',
      '4:28 à 4:34 | 50:00 à 50:00',
    ]);
    const { platSKm, troncons } = repartirTemps(PARCOURS, 3000, 'route');
    expect(platSKm.min).toBeCloseTo(284.9544, 4);
    expect(platSKm.max).toBeCloseTo(288.5725, 4);
    expect(troncons[1]!.allureSKm.min).toBeCloseTo(336.187, 4);
    expect(troncons[1]!.allureSKm.max).toBeCloseTo(347.6444, 4);
  });

  it.each(TERRAINS_STRATEGIE)('finit exactement au temps visé et avance à chaque tronçon (%s)', (terrain) => {
    for (const tempsS of [1, 3000, 11_400, 259_200]) {
      const { troncons } = repartirTemps(PARCOURS, tempsS, terrain);
      expect(troncons.at(-1)!.cumulS).toEqual({ min: tempsS, max: tempsS });
      expect(troncons.at(-1)!.finM).toBe(10_000);
      let avant = 0;
      for (const { distanceM, allureSKm, cumulS } of troncons) {
        expect(allureSKm.min).toBeGreaterThan(0);
        expect(cumulS.min).toBeGreaterThan(avant);
        expect(cumulS.min - avant).toBeLessThanOrEqual((allureSKm.max * distanceM) / 1000 + 1e-6);
        avant = cumulS.min;
      }
    }
  });

  it.each(TERRAINS_STRATEGIE)('sans montée, ou à pente égale partout, l’allure est la même partout (%s)', (terrain) => {
    for (const pente of [0, 0.05]) {
      const troncons = [1000, 6000, 3000].map((distanceM) => ({ distanceM, monteeM: distanceM * pente }));
      for (const { allureSKm } of repartirTemps(troncons, 3000, terrain).troncons) {
        expect(allureSKm.min).toBeCloseTo(300, 9);
        expect(allureSKm.max).toBeCloseTo(300, 9);
      }
    }
  });

  it.each(TERRAINS_STRATEGIE)('couper un tronçon en deux à la même pente ne change aucun passage (%s)', (terrain) => {
    const coupe = [
      { distanceM: 4000, monteeM: 20 },
      { distanceM: 500, monteeM: 25 },
      { distanceM: 1500, monteeM: 75 },
      { distanceM: 4000, monteeM: 0 },
    ];
    const entier = repartirTemps(PARCOURS, 3000, terrain).troncons;
    const [premier, , troisieme, dernier] = repartirTemps(coupe, 3000, terrain).troncons;
    for (const [a, b] of [
      [premier!, entier[0]!],
      [troisieme!, entier[1]!],
      [dernier!, entier[2]!],
    ] as const) {
      expect(a.finM).toBe(b.finM);
      expect(a.cumulS.min).toBeCloseTo(b.cumulS.min, 9);
      expect(a.cumulS.max).toBeCloseTo(b.cumulS.max, 9);
    }
  });

  it('monter davantage ralentit ce tronçon et laisse moins de temps aux autres', () => {
    const plusRaide = PARCOURS.map((troncon, i) => (i === 1 ? { ...troncon, monteeM: 200 } : troncon));
    const [avant, apres] = [PARCOURS, plusRaide].map((parcours) => repartirTemps(parcours, 3000, 'route').troncons);
    expect(apres![1]!.allureSKm.min).toBeGreaterThan(avant![1]!.allureSKm.max);
    expect(apres![2]!.allureSKm.max).toBeLessThan(avant![2]!.allureSKm.min);
  });
});

describe('allures à l’écran', () => {
  const troncons = [
    { distanceM: 4125, monteeM: 20 },
    { distanceM: 38_070, monteeM: 0 },
  ];
  const ecran = (langue: 'fr' | 'en') =>
    // Les espaces insécables de la typographie se lisent ici comme des espaces.
    renderToStaticMarkup(
      createElement(Repartition, { course: { distanceM: 42_195, tempsS: 12_600, terrain: 'route', troncons }, langue }),
    ).replace(/\s/g, ' ');

  it('montre les kilomètres tels qu’ils ont été écrits, au mètre près', () => {
    for (const texte of ['42,195 km en 3:30:00', 'Km 0 à 4,125', 'Km 4,125 à 42,195'])
      expect(ecran('fr')).toContain(texte);
    for (const texte of ['42.195 km in 3:30:00', 'Km 0 to 4.125', 'Km 4.125 to 42.195'])
      expect(ecran('en')).toContain(texte);
  });

  it('dit la source, ce qui reste inconnu et l’absence de relecture qualifiée', () => {
    for (const texte of [
      'Scarf, 2007',
      'L’écart d’une personne à l’autre n’est pas connu : seul le résumé de l’étude a été lu.',
      'Aucune personne qualifiée en sciences du sport ne l’a encore relu.',
    ])
      expect(ecran('fr')).toContain(texte);
    for (const texte of [
      'Scarf, 2007',
      'How much this varies from one person to another is not known: only the abstract of the study was read.',
      'Nobody qualified in sport science has reviewed it yet.',
    ])
      expect(ecran('en')).toContain(texte);
  });
});

describe('saisie de la stratégie', () => {
  const SAISIE = {
    distance: '10',
    temps: '50:00',
    terrain: 'route',
    fin1: '4',
    montee1: '20',
    fin2: '6',
    montee2: '100',
    monteeArrivee: '0',
  };
  const erreurs = (changes: Record<string, string | undefined>) => {
    const lecture = lireStrategie({ ...SAISIE, ...changes });
    return 'erreurs' in lecture ? lecture.erreurs : null;
  };

  it('lit les tronçons du départ à l’arrivée, virgule ou point, et saute une ligne vide', () => {
    const attendu = { distanceM: 10_000, tempsS: 3000, terrain: 'route', troncons: PARCOURS };
    expect(lireStrategie(SAISIE)).toEqual(attendu);
    const avecTrou = { ...SAISIE, fin2: ' ', montee2: '', fin4: '6.0', montee4: ' 100 ' };
    expect(lireStrategie(avecTrou)).toEqual(attendu);
    expect(lireStrategie({ ...SAISIE, distance: '42,195', temps: '3:30:00', montee2: '1 000', fin2: '20,5' })).toEqual({
      distanceM: 42_195,
      tempsS: 12_600,
      terrain: 'route',
      troncons: [
        { distanceM: 4000, monteeM: 20 },
        { distanceM: 16_500, monteeM: 1000 },
        { distanceM: 21_695, monteeM: 0 },
      ],
    });
  });

  it.each([
    ['distance illisible', { distance: 'dix' }, { distance: 'distance' }],
    ['distance absente', { distance: undefined }, { distance: 'distance' }],
    ['temps illisible', { temps: '50 min' }, { temps: 'temps' }],
    ['50 lu comme 50 secondes', { temps: '50' }, { temps: 'tropVite' }],
    ['terrain non choisi', { terrain: '' }, { terrain: 'terrain' }],
    ['terrain inconnu', { terrain: 'toString' }, { terrain: 'terrain' }],
    ['montée absente : ce n’est pas zéro', { montee1: '' }, { montee1: 'montee' }],
    ['montée négative', { montee1: '-20' }, { montee1: 'montee' }],
    ['montée à décimale', { montee1: '20,5' }, { montee1: 'montee' }],
    ['montée de l’arrivée absente', { monteeArrivee: undefined }, { monteeArrivee: 'montee' }],
    ['montée sans fin de tronçon', { fin2: '' }, { fin2: 'finManquante' }],
    ['fin illisible', { fin2: 'six' }, { fin2: 'finIllisible' }],
    ['fin avant la précédente', { fin2: '3' }, { fin2: 'finHorsParcours' }],
    ['fin à l’arrivée', { fin2: '10' }, { fin2: 'finHorsParcours' }],
    ['pente trop forte', { montee2: '901' }, { montee2: 'pente' }],
    ['un seul tronçon', { fin1: '', montee1: '', fin2: '', montee2: '' }, { fin1: 'unTroncon' }],
  ])('refuse et ne calcule rien : %s', (_, changes, attendues) => {
    expect(erreurs(changes)).toEqual(attendues);
  });

  it('accepte la pente la plus forte de la source, et dit tous les défauts d’un envoi vide', () => {
    expect(erreurs({ montee2: '900' })).toBeNull();
    expect(lireStrategie({})).toEqual({ erreurs: { distance: 'distance', temps: 'temps', terrain: 'terrain' } });
    expect(lireStrategie({ distance: '10' })).toEqual({
      erreurs: { temps: 'temps', terrain: 'terrain', fin1: 'unTroncon', monteeArrivee: 'montee' },
    });
  });
});

describe('lien gardé de la stratégie', () => {
  const PAGE = '/mon-espace/performance/strategie';
  /** Ce que la page lit de son adresse : chaque champ, une fois. */
  const relire = (adresse: string) => Object.fromEntries(new URL(adresse, 'https://exemple.test').searchParams);
  /** Ce que la connexion garde de la page demandée, puis rouvre. */
  const apresConnexion = (adresse: string) =>
    suiteSure(new URL(renvoiPagePrivee(null, adresse)!, 'https://exemple.test').searchParams.get('suite') ?? '');

  it('garde les champs remplis, dans l’ordre de la page, et laisse les lignes vides et les noms inconnus', () => {
    expect(adresseStrategie({})).toBe(PAGE);
    expect(
      adresseStrategie({
        monteeArrivee: '0',
        fin1: ' 4 ',
        montee1: '20',
        fin2: '',
        montee2: ' ',
        temps: '50:00',
        terrain: 'route',
        distance: '10',
        suite: 'https://exemple.test/',
      }),
    ).toBe(`${PAGE}?distance=10&temps=50%3A00&terrain=route&fin1=4&montee1=20&monteeArrivee=0`);
  });

  it.each([
    ['complète', { distance: '42,195', temps: '3:30:00', terrain: 'route', fin1: '20,5', montee1: '1 000' }],
    ['sans montée', { distance: '10', temps: '50:00', terrain: 'route', fin1: '4', montee1: '' }],
    ['sans distance', { distance: '', temps: '50:00', terrain: 'route', fin1: '4', montee1: '20' }],
    ['illisible', { distance: '10&temps=1', temps: '#', terrain: '%2f%2f', fin1: '4', montee1: '20' }],
  ])('redonne la même lecture après la connexion, défauts compris : saisie %s', (_, champs) => {
    const retour = relire(apresConnexion(adresseStrategie(champs)));
    expect(retour.distance).toBeDefined();
    expect(lireStrategie(retour)).toEqual(lireStrategie(champs));
  });

  it('un parcours complet, écrit le plus long possible, revient entier après la connexion', () => {
    const champs: Record<string, string> = { distance: '299,999', temps: '23:59:59', terrain: 'montagne' };
    for (const n of [1, 2, 3, 4, 5]) Object.assign(champs, { [`fin${n}`]: `${n}00,125`, [`montee${n}`]: '10000' });
    champs.monteeArrivee = '10000';
    const adresse = adresseStrategie(champs);
    expect(adresse.length).toBeGreaterThan(200);
    expect(apresConnexion(adresse)).toBe(adresse);
    expect(relire(apresConnexion(adresse))).toEqual(champs);
  });
});
