import { describe, expect, it } from 'vitest';
import { lireCanoniqueDepuisSeances, type LecturesCanoniques, type SeanceScientifique } from '@/lib/science';
import {
  construireRapportChargeVolume,
  ErreurRapportChargeVolume,
  serialiserRapportChargeVolume,
} from '@/lib/science/reports/charge-volume';

const FIN = '2026-12-27';
function seance(modifications: Partial<SeanceScientifique> = {}): SeanceScientifique {
  return {
    date: FIN,
    distanceM: 5000,
    dureeS: 1800,
    rpe: 6,
    doublonDe: null,
    sport: 'course',
    origine: 'saisie',
    ...modifications,
  };
}
function lire(seances: SeanceScientifique[] = [seance()]): LecturesCanoniques {
  return lireCanoniqueDepuisSeances(seances, FIN);
}
function mesures(seances: SeanceScientifique[]) {
  return construireRapportChargeVolume(lire(seances)).mesures;
}

describe('REPORTS-MVP-01 : contrat scientifique des agrégats exportés', () => {
  it('utilise les calculs canoniques réels et des unités explicites, sans recalcul du moteur', () => {
    const lectures = lire([
      seance(),
      seance({ date: '2026-12-23', distanceM: 10_000, dureeS: 3600, rpe: 4, origine: 'fichier' }),
    ]);
    const r = construireRapportChargeVolume(lectures);
    expect(r).toMatchObject({
      schema: 'benex.rapport.charge-volume',
      versionSchema: 1,
      fenetre: { debutExclus: '2026-12-20', finIncluse: FIN, fuseau: 'America/Montreal' },
      provenance: { pile: 'core', contrat: 'lectures-canoniques', categories: ['saisie', 'import'] },
      comparaison: null,
    });
    expect(r.mesures).toMatchObject([
      {
        mesure: 'charge',
        etat: 'complete',
        valeur: 420,
        natureValeur: 'total-connu',
        unite: 'points-foster',
        methode: 'foster-rpe-minutes',
        couverture: { connues: 2, inconnues: 0, totalRetenues: 2, fraction: 1 },
        eligibleComparaison: true,
        motifAbstention: null,
      },
      {
        mesure: 'volume',
        etat: 'complete',
        valeur: 15000,
        natureValeur: 'total-connu',
        unite: 'm',
        methode: 'somme-metres-course',
        couverture: { connues: 2, inconnues: 0, totalRetenues: 2, fraction: 1 },
        eligibleComparaison: true,
        motifAbstention: null,
      },
    ]);
    expect(r.mesures[0].libelle).toEqual({
      fr: 'Charge de course dérivée (Foster)',
      en: 'Derived running load (Foster)',
    });
    expect(r.mesures[0].limite).toEqual({
      fr: expect.stringMatching(/RPE déclarés.*estimation dérivée.*pas une mesure physiologique directe/),
      en: expect.stringMatching(/self-reported RPE.*derived estimate.*not a direct physiological measurement/),
    });
    expect(r.mesures[1].limite).toEqual({
      fr: expect.stringMatching(/Somme dérivée.*ne garantit pas une mesure directe/),
      en: expect.stringMatching(/Sum derived.*does not guarantee direct distance measurement/),
    });
    expect(JSON.parse(serialiserRapportChargeVolume(lectures))).toEqual(r);
  });

  it('un vrai zéro Foster après arrondi reste zéro complet, même avec un volume non nul', () => {
    const [charge, volume] = mesures([seance({ dureeS: 1, distanceM: 1, rpe: 1 })]);
    expect(charge).toMatchObject({
      etat: 'complete',
      valeur: 0,
      natureValeur: 'total-connu',
      eligibleComparaison: true,
    });
    expect(volume).toMatchObject({ etat: 'complete', valeur: 1 });
  });

  it('un zéro partiel est seulement le sous-total connu et interdit de comparaison', () => {
    const [charge] = mesures([seance({ dureeS: 1, rpe: 1 }), seance({ rpe: null })]);
    expect(charge).toMatchObject({
      etat: 'partielle',
      valeur: 0,
      natureValeur: 'sous-total-connu',
      couverture: { connues: 1, inconnues: 1, fraction: 0.5 },
      eligibleComparaison: false,
    });
    expect(charge.motifAbstention).toEqual({
      fr: expect.stringContaining('Sous-total'),
      en: expect.stringContaining('subtotal'),
    });
  });

  it('charge partielle, volume complet : couvertures distinctes et aucune comparaison calculée', () => {
    const [charge, volume] = mesures([seance(), seance({ rpe: null })]);
    expect(charge).toMatchObject({
      etat: 'partielle',
      valeur: 180,
      natureValeur: 'sous-total-connu',
      couverture: { connues: 1, inconnues: 1, totalRetenues: 2, fraction: 0.5 },
      eligibleComparaison: false,
    });
    expect(volume).toMatchObject({
      etat: 'complete',
      valeur: 10000,
      couverture: { connues: 2, inconnues: 0, fraction: 1 },
    });
  });

  it('volume partiel, charge complète : les distances invalides ne sont pas transformées en mètres', () => {
    const [charge, volume] = mesures([seance(), seance({ distanceM: Number.NaN })]);
    expect(charge).toMatchObject({ etat: 'complete', valeur: 360 });
    expect(volume).toMatchObject({
      etat: 'partielle',
      valeur: 5000,
      eligibleComparaison: false,
      couverture: { connues: 1, inconnues: 1, fraction: 0.5 },
    });
  });

  it('séances retenues mais grandeurs indisponibles : null et couverture zéro avec dénominateur réel', () => {
    const ms = mesures([seance({ distanceM: 0, rpe: null }), seance({ distanceM: -10, dureeS: undefined })]);
    for (const m of ms) {
      expect(m).toMatchObject({
        etat: 'indisponible',
        valeur: null,
        natureValeur: 'absence',
        couverture: { connues: 0, inconnues: 2, totalRetenues: 2, fraction: 0 },
        eligibleComparaison: false,
      });
      expect(m.motifAbstention).toEqual({
        fr: expect.stringContaining('pas zéro'),
        en: expect.stringContaining('not zero'),
      });
    }
  });

  it('fenêtre vide : null plutôt que zéro, couverture non définie, repos non attesté', () => {
    const ms = mesures([]);
    for (const m of ms) {
      expect(m).toMatchObject({
        etat: 'vide',
        valeur: null,
        natureValeur: 'absence',
        couverture: { connues: 0, inconnues: 0, totalRetenues: 0, fraction: null },
        eligibleComparaison: false,
      });
      expect(m.motifAbstention).toEqual({ fr: expect.stringContaining('repos'), en: expect.stringContaining('rest') });
    }
  });

  it('respecte limites de fenêtre, exclusion Strava, sport non-course, doublon et permutation', () => {
    const donnees = [
      seance({ date: '2026-12-20', distanceM: 100000 }),
      seance({ date: '2026-12-21', origine: 'fichier' }),
      seance({ date: FIN, origine: 'direct' }),
      seance({ date: '2026-12-28', distanceM: 100000 }),
      seance({ origine: 'strava', distanceM: 100000 }),
      seance({ sport: 'marche', distanceM: 100000 }),
      seance({ sport: undefined, distanceM: 100000 }),
      seance({ doublonDe: 'synthetic-duplicate', distanceM: 100000 }),
    ];
    const r = construireRapportChargeVolume(lire(donnees));
    expect(r.mesures).toMatchObject([{ valeur: 360 }, { valeur: 10000 }]);
    expect(r.provenance.categories).toEqual(['import']);
    expect(serialiserRapportChargeVolume(lire([...donnees].reverse()))).toBe(
      serialiserRapportChargeVolume(lire(donnees)),
    );
    // Refuse l’origine brute "direct", pas le mot « directe » dans la limite scientifique fixe.
    expect(serialiserRapportChargeVolume(lire(donnees))).not.toMatch(
      /strava|synthetic-duplicate|"direct"|fichier|doublon|"origines"|"sports"|"sources"/i,
    );
  });

  it('les seules exclusions Strava et doublon ne modifient ni le rapport ni ses compteurs publiés', () => {
    const base = [seance()];
    expect(
      serialiserRapportChargeVolume(
        lire([...base, seance({ origine: 'strava', distanceM: 12345 }), seance({ doublonDe: 'fixture-not-exported' })]),
      ),
    ).toBe(serialiserRapportChargeVolume(lire(base)));
  });

  it('une fraction de mètre positive reste une valeur canonique, aucune conversion ou troncature', () => {
    expect(mesures([seance({ distanceM: 12.25 })])[1]).toMatchObject({ valeur: 12.25, unite: 'm', etat: 'complete' });
  });

  it('le rapport est une copie et ne modifie ni la lecture ni les libellés fixes des suivants', () => {
    const l = lire();
    const avant = structuredClone(l);
    const r = construireRapportChargeVolume(l);
    r.fenetre.finIncluse = '1900-01-01';
    r.mesures[0].limite.fr = 'modifiable';
    r.provenance.categories.push('import');
    expect(l).toEqual(avant);
    expect(construireRapportChargeVolume(l).mesures[0].limite.fr).not.toBe('modifiable');
  });

  it('origine absente non réécrite ; provenance catégorielle uniquement', () => {
    const r = construireRapportChargeVolume(
      lire([seance({ origine: undefined }), seance({ origine: 'connecteur' }), seance()]),
    );
    expect(r.provenance.categories).toEqual(['saisie', 'import', 'non-renseignee']);
  });

  it.each(['core', 'intelligence', 'performance-lab', 'domaine'] as const)(
    'accepte les quatre adaptateurs canoniques : %s',
    (pile) => {
      const r = construireRapportChargeVolume(lireCanoniqueDepuisSeances([seance()], FIN, pile));
      expect(r.provenance.pile).toBe(pile);
      expect(r.mesures).toMatchObject([{ valeur: 180 }, { valeur: 5000 }]);
    },
  );

  it('projection sur liste blanche : omet tous les champs hors contrat, même avec toJSON injecté', () => {
    const payload = 'INJECTED_PRIVATE_VALUE';
    const lectures = lire();
    const charge = Object.assign(lectures.charge7, {
      athleteId: payload,
      title: '=HYPERLINK("https://invalid.example")',
      gps: [1.2, 3.4],
      fc: 179,
      bilanSante: payload,
      toJSON: () => ({ payload }),
    });
    Object.assign(charge.sources, { titre: payload, url: payload, toJSON: () => payload });
    Object.assign(charge.fenetre!, { nom: payload, toJSON: () => payload });
    Object.assign(charge.provenance, { email: payload, toJSON: () => payload });
    Object.assign(lectures, { score: 99, id: payload, notes: payload, toJSON: () => payload });
    const json = serialiserRapportChargeVolume(lectures);
    expect(json).not.toMatch(
      /INJECTED_PRIVATE_VALUE|HYPERLINK|invalid\.example|athleteId|gps|bilanSante|toJSON|score|email|notes|url/i,
    );
    expect(JSON.parse(json)).toEqual(construireRapportChargeVolume(lire()));
  });
});

describe('REPORTS-MVP-01 : rejet fermé des entrées incompatibles', () => {
  type Mutation = (l: LecturesCanoniques) => void;
  const invalides: [string, Mutation][] = [
    [
      'NaN',
      (l) => {
        l.charge7.valeur = Number.NaN;
      },
    ],
    [
      '+Infinity',
      (l) => {
        l.volume7.valeur = Number.POSITIVE_INFINITY;
      },
    ],
    [
      '-Infinity',
      (l) => {
        l.charge7.valeur = Number.NEGATIVE_INFINITY;
      },
    ],
    [
      'charge négative',
      (l) => {
        l.charge7.valeur = -1;
      },
    ],
    [
      'charge non entière',
      (l) => {
        l.charge7.valeur = 0.25;
      },
    ],
    [
      'volume nul impossible selon la méthode',
      (l) => {
        l.volume7.valeur = 0;
      },
    ],
    [
      'volume négatif',
      (l) => {
        l.volume7.valeur = -1;
      },
    ],
    [
      'valeur absente complete',
      (l) => {
        l.charge7.valeur = null;
      },
    ],
    [
      'compteur négatif',
      (l) => {
        l.volume7.connues = -1;
      },
    ],
    [
      'compteur fractionnaire',
      (l) => {
        l.charge7.connues = 0.5;
      },
    ],
    [
      'compteur non fini',
      (l) => {
        l.charge7.inconnues = Infinity;
      },
    ],
    [
      'compteur non sûr',
      (l) => {
        l.charge7.connues = Number.MAX_SAFE_INTEGER + 1;
      },
    ],
    [
      'état partiel incohérent',
      (l) => {
        l.charge7.etat = 'partielle';
      },
    ],
    [
      'état vide incohérent',
      (l) => {
        l.volume7.etat = 'vide';
      },
    ],
    [
      'unité erronée',
      (l) => {
        l.volume7.unite = 's';
      },
    ],
    [
      'méthode native',
      (l) => {
        l.charge7.methode = 'intelligence-chargeFenetre';
      },
    ],
    [
      'méthode injectée',
      (l) => {
        l.volume7.methode = '<script>secret</script>';
      },
    ],
    [
      'fenêtre absente',
      (l) => {
        l.volume7.fenetre = null;
      },
    ],
    [
      'date impossible',
      (l) => {
        l.volume7.fenetre = { ...l.volume7.fenetre!, finIncluse: '2026-02-30' };
      },
    ],
    [
      'fenêtre non 7 jours',
      (l) => {
        l.volume7.fenetre = { ...l.volume7.fenetre!, debutExclus: '2026-12-19' };
      },
    ],
    [
      'fenêtres différentes',
      (l) => {
        l.volume7.fenetre = { ...l.volume7.fenetre!, debutExclus: '2026-12-19', finIncluse: '2026-12-26' };
      },
    ],
    [
      'fuseau non autorisé',
      (l) => {
        Object.assign(l.volume7.fenetre!, { fuseau: 'UTC' });
      },
    ],
    [
      'pile injectée',
      (l) => {
        Object.assign(l.charge7.provenance, { pile: 'private-id' });
      },
    ],
    [
      'fonction injectée',
      (l) => {
        l.charge7.provenance.fonction = 'private-id';
      },
    ],
    [
      'piles différentes',
      (l) => {
        l.volume7.provenance = { pile: 'domaine', fonction: 'adaptateur-domaine' };
      },
    ],
    [
      'origine interdite présente',
      (l) => {
        l.volume7.sources.origines = ['strava'];
      },
    ],
    [
      'origine libre injectée',
      (l) => {
        l.volume7.sources.origines = ['=injected'];
      },
    ],
    [
      'sport différent',
      (l) => {
        l.volume7.sources.sports = ['marche'];
      },
    ],
    [
      'compteur source excessif',
      (l) => {
        l.volume7.sources.manuelles = 2;
      },
    ],
    [
      'origine et compteur incompatibles',
      (l) => {
        l.volume7.sources.origines = ['fichier'];
      },
    ],
    [
      'source non finie',
      (l) => {
        l.charge7.sources.stravaExclues = Infinity;
      },
    ],
    [
      'populations différentes',
      (l) => {
        l.charge7.connues = 2;
      },
    ],
    [
      'exclusions différentes',
      (l) => {
        l.charge7.sources.doublonsIgnores = 1;
      },
    ],
  ];
  invalides.push(
    [
      'origine dupliquée',
      (l) => {
        l.volume7.sources.origines = ['saisie', 'saisie'];
      },
    ],
    [
      'plusieurs catégories source pour un seul import',
      (l) => {
        l.volume7.sources.origines = ['fichier', 'direct'];
        l.volume7.sources.manuelles = 0;
        l.volume7.sources.importees = 1;
      },
    ],
    [
      'liste d’origine creuse',
      (l) => {
        l.volume7.sources.origines = Array<string>(1);
      },
    ],
  );
  it.each(invalides)('refuse %s, sans sérialiser une donnée artificielle', (_nom, modifier) => {
    const l = lire();
    modifier(l);
    expect(() => serialiserRapportChargeVolume(l)).toThrow(ErreurRapportChargeVolume);
    expect(() => serialiserRapportChargeVolume(l)).toThrow(
      'Lectures canoniques incompatibles avec le rapport charge/volume.',
    );
  });

  it.each(['vide', 'indisponible'] as const)('refuse zéro artificiel si %s', (etat) => {
    const l = lire(etat === 'vide' ? [] : [seance({ rpe: null, distanceM: 0 })]);
    l.charge7.valeur = 0;
    expect(() => construireRapportChargeVolume(l)).toThrow(ErreurRapportChargeVolume);
  });

  it('refuse un débordement de somme canonique réelle : aucune conversion Infinity → null lors de la sérialisation', () => {
    const l = lire([seance({ distanceM: Number.MAX_VALUE }), seance({ distanceM: Number.MAX_VALUE })]);
    expect(l.volume7.valeur).toBe(Infinity);
    expect(() => serialiserRapportChargeVolume(l)).toThrow(ErreurRapportChargeVolume);
  });
});
