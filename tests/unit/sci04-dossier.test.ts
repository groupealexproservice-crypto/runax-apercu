/**
 * Le dossier de validation externe (docs/science/dossier-validation-externe.md), lu comme le lira une personne qualifiée :
 * ses tableaux donnent le journal et les bilans, les moteurs les jouent, et chaque résultat écrit doit être le leur. Un
 * exemple faux, une version dépassée, une source oubliée ou une fiche incomplète échouent. Personne fictive.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { CONTRATS_MOTEURS, IDS_MOTEURS, SOURCES_MOTEURS, type IdMoteur } from '@/lib/intelligence/contrat';
import { mesurerRisque } from '@/lib/intelligence/mesures-risque';
import { assemblerIntelligence, type SortieIntelligence } from '@/lib/intelligence/moteur';
import { niveauPratique, scorePerformance } from '@/lib/intelligence/performance-score';
import type { BilanIndex } from '@/lib/intelligence/recovery-index';
import { signauxPrudents } from '@/lib/intelligence/risque';

const DOSSIER = readFileSync('docs/science/dossier-validation-externe.md', 'utf8');
const JOUR = '2026-12-26';
const ilYA = (jours: number) => ajouterJoursIso(JOUR, -jours);

/** Le texte sous un titre, jusqu'au prochain titre de même niveau ou plus haut. */
function sous(titre: string, texte = DOSSIER): string {
  const debut = `\n${texte}`.indexOf(`\n${titre}\n`);
  if (debut < 0) throw new Error(`Titre absent : ${titre}`);
  const suite = texte.slice(debut + titre.length + 1);
  const fin = suite.search(new RegExp(`^#{1,${titre.indexOf(' ')}} `, 'm'));
  return fin < 0 ? suite : suite.slice(0, fin);
}
const plat = (texte: string) => texte.replace(/[*`]/g, '').replace(/\s+/g, ' ');
const lignes = (texte: string) =>
  texte
    .split('\n')
    .filter((ligne) => /^\| +\d/.test(ligne))
    .map((ligne) => ligne.split('|').map((cellule) => cellule.trim()))
    .map(([, ...cellules]) => cellules);
const nombre = (texte = '') => Number(/[\d\s]+(?:,\d+)?/.exec(texte)?.[0].replace(/\s/g, '').replace(',', '.'));
const secondes = (texte = '') =>
  nombre(texte) * 60 + (/ (\d+) s$/.test(texte) ? nombre(/ (\d+) s$/.exec(texte)?.[1]) : 0);
const chrono = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const fr = (n: number | null) =>
  String(n)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+$)/, ' ');

const sortie = (
  [jours, distance, duree, effort]: readonly (string | undefined)[],
  champs: Partial<SortieIntelligence> = {},
): SortieIntelligence => ({
  ...{ date: ilYA(nombre(jours)), distanceM: Math.round(nombre(distance) * 1000), dureeS: secondes(duree) },
  ...{ rpe: nombre(effort), deniveleM: null, doublonDe: null, sport: 'course', origine: 'saisie', terrain: 'route' },
  ...champs,
});
const courses = lignes(sous('### Courses du journal'));
const autres = lignes(sous('### Autres sorties')).map((ligne) => {
  const [, , , , quoi = ''] = ligne;
  if (quoi.includes('Strava')) return sortie(ligne, { origine: 'strava' });
  if (quoi.includes('marche')) return sortie(ligne, { sport: 'marche' });
  return sortie(ligne, { origine: 'fichier', doublonDe: 'la course de la veille' });
});
const bilans = lignes(sous('### Bilans déclarés')).map(([jours, fatigue, sommeil, qualite]): BilanIndex => ({
  ...{ date: ilYA(nombre(jours)), fatigue: nombre(fatigue) },
  ...{ sommeilMin: nombre(sommeil), qualiteSommeil: nombre(qualite) },
}));
const lire = (champs: Partial<Parameters<typeof assemblerIntelligence>[0]> = {}) =>
  assemblerIntelligence({
    ...{ aujourdhui: JOUR, sorties: [...courses.map((ligne) => sortie(ligne)), ...autres], bilans, tests: [] },
    ...{ accordRecuperation: true, distanceCibleM: 10_000, terrainVise: 'sentier', discipline: 'route' },
    ...{ objectif: null, versionProfil: null, seancesManquees: 2 },
    ...champs,
  });
const lu = lire();

/** Second exemple de Risk Monitor : les charges sont lues dans la phrase du dossier. */
const [, regulieres, ...montantes] = (
  /(21) jours à (150) points, puis ([\d, et]+)points/.exec(plat(sous('## 7. Risk Monitor, version 3'))) ?? []
)
  .slice(1)
  .flatMap((groupe) => groupe.match(/\d+/g) ?? [])
  .map(Number);
const chaqueJour = Array.from({ length: 28 }, (_, jours) => {
  const charge = jours < 7 ? (montantes[6 - jours] ?? 0) : (regulieres ?? 0);
  const minutes = charge / 5;
  return sortie([String(jours), `${minutes / 6} km`.replace('.', ','), `${minutes} min`, '5']);
});
const risque = mesurerRisque(chaqueJour, JOUR);

const RESULTATS: Record<IdMoteur, readonly string[]> = {
  intelligence: [
    `= ${fr(lu.charge7)} points.`,
    `= ${fr(lu.charge28)} points.`,
    lu.acwr === null ? "Il n'est pas affiché" : 'affiché',
  ],
  'performance-score': [`affiché ${lu.score.valeur} sur 100, confiance élevée`],
  'recovery-index': [`affiché ${lu.recuperation.valeur} sur 100, confiance élevée`],
  'adaptive-training': ['Réponse : ne pas augmenter le volume suivant.'],
  'digital-athlete': [
    `= ${lu.athlete.metres7 / 1000} km sur 7 jours`,
    `= ${lu.athlete.metres28 / 1000} km sur 28 jours`,
    `: ${chrono(lu.athlete.allureMedianeSKm ?? 0)} par km.`,
    'pratique régulière.',
  ],
  'race-predictor': [
    `= ${fr(lu.prediction.estimeS)} secondes, soit ${chrono(lu.prediction.estimeS ?? 0)}.`,
    `soit de ${chrono(lu.prediction.basS ?? 0)} à ${chrono(lu.prediction.hautS ?? 0)}.`,
    'Confiance moyenne, pour deux raisons',
  ],
  'risk-monitor': [
    'aucun signal',
    `= ${fr(risque.chargeRecente)} points, contre 7 × 150 = ${fr(risque.chargePrecedente)} la semaine d'avant`,
    `= ${fr(risque.acwr)}, au-dessus de 1,5`,
    `= ${fr(risque.monotonie)}, à 2 ou plus`,
  ],
  'data-hub': [
    `= ${lu.hub.seances}, soit douze courses`,
    `${lu.hub.seancesRetenues} dans les totaux, ${lu.hub.doublons} doublon, ${lu.hub.stravaExclues} sortie Strava`,
    `= ${(lu.hub.metres ?? 0) / 1000} km.`,
    `= ${(lu.hub.dureeS ?? 0) / 60} minutes en tout, soit 11 h 01`,
  ],
};

describe('dossier de validation externe : chaque fiche', () => {
  it.each(IDS_MOTEURS.map((id, i) => [id, `## ${i + 1}. ${CONTRATS_MOTEURS[id].nom}, version`] as const))(
    '%s : version du code, parties, sources du contrat et seuils laissés à la personne qui valide',
    (id, titre) => {
      const { version, formules, nom } = CONTRATS_MOTEURS[id];
      const fiche = sous(`${titre} ${version}`);
      expect([...fiche.matchAll(/^### (.*)$/gm)].map(([, partie]) => partie)).toEqual([
        ...["Ce qu'il affirme", 'Formule et source', 'Exemple refait à la main', 'Données et accord nécessaires'],
        ...['Questions', 'Ce qui ferait refuser'],
      ]);
      const formule = plat(sous('### Formule et source', fiche));
      for (const [cle, reference] of Object.entries(SOURCES_MOTEURS)) {
        const [, auteur, annee] = /^(\S+).*, (\d{4})\.$/.exec(reference) ?? [];
        const citee = formules.some(({ source }) => source === cle);
        expect(formule.includes(`${auteur}, ${annee}`), `${nom}, ${cle}`).toBe(citee);
        expect(plat(sous('## Sources')), cle).toContain(reference);
      }
      expect(plat(sous('### Ce qui ferait refuser', fiche))).toContain('à fixer par la personne qui valide');
      expect(sous('## Décision')).toMatch(new RegExp(`^\\| ${nom} +\\| ${version} +\\|`, 'm'));
    },
  );

  it('chaque question a son numéro, une seule fois et dans l’ordre', () => {
    const numeros = [...DOSSIER.matchAll(/^- ([A-Z]{2})-(\d+)\. /gm)].map(([, moteur, n]) => ({
      moteur,
      n: Number(n),
    }));
    expect(new Set(numeros.map(({ moteur }) => moteur))).toEqual(
      new Set(['IN', 'PS', 'RI', 'AT', 'DA', 'RP', 'RM', 'DH', 'CO']),
    );
    const vus = new Map<string | undefined, number>();
    for (const { moteur, n } of numeros) {
      expect(n, moteur).toBe((vus.get(moteur) ?? 0) + 1);
      vus.set(moteur, n);
    }
  });
});

describe('dossier de validation externe : les exemples, joués par les moteurs', () => {
  it('le tableau des courses donne la charge et l’allure de chaque ligne', () => {
    expect(courses).toHaveLength(12);
    for (const [jours, distance, duree, effort, charge, allure] of courses) {
      expect([nombre(charge), allure], `${jours} jours avant`).toEqual([
        ...[nombre(effort) * nombre(duree), chrono(secondes(duree) / nombre(distance))],
      ]);
    }
  });

  it.each(IDS_MOTEURS.map((id, i) => [id, i + 1] as const))(
    '%s : les résultats écrits sont ceux du moteur',
    (id, rang) => {
      const { nom, version } = CONTRATS_MOTEURS[id];
      const exemple = plat(sous('### Exemple refait à la main', sous(`## ${rang}. ${nom}, version ${version}`)));
      for (const resultat of RESULTATS[id]) expect(exemple).toContain(resultat);
    },
  );

  it('les réponses en mots : confiances, raisons, niveau, proposition et signaux', () => {
    expect([lu.score.confiance, lu.recuperation.confiance, lu.prediction.confiance]).toEqual([
      ...['elevee', 'elevee', 'moyenne'],
    ]);
    expect(lu.prediction.facteurs).toEqual(['prediction-riegel', 'distance-eloignee', 'terrain-different']);
    expect(lu.athlete.niveau).toBe('regulier');
    expect([lu.adaptation.code, lu.adaptation.facteurs]).toEqual(['alleger', ['seances-prevues-manquees']]);
    expect(lu.adaptation.texte).toContain('Le volume suivant n’est pas augmenté.');
    expect(lu.signaux).toEqual([]);
    expect(lu.signauxNonCalcules.map(({ code }) => code)).toEqual(['acwr-eleve', 'monotonie-elevee']);
    expect(signauxPrudents({ ...risque, fatigueDeclaree: null }).map(({ code }) => code)).toEqual([
      ...['charge-hausse', 'acwr-eleve', 'monotonie-elevee'],
    ]);
  });
});

describe('dossier de validation externe : les faits « à connaître »', () => {
  const seance = (jours: number, km: number, rpe = 5, minutes = km * 6) =>
    sortie([String(jours), `${km} km`.replace('.', ','), `${minutes} min`, String(rpe)]);
  const score = (...seances: SortieIntelligence[]) => scorePerformance(seances, JOUR).valeur;

  it('Performance Score : 64 pour quatre courses, 31 au plus bas, et 3 points de plus en doublant le volume', () => {
    const quatre = [seance(2, 6), seance(9, 6), seance(16, 6), seance(23, 6)];
    expect(score(...quatre)).toBe(64);
    expect(score(...quatre, seance(4, 6), seance(11, 6), seance(18, 6), seance(25, 6))).toBe(73);
    // Le plus bas possible : trois courses courtes, presque plus de distance, et une charge qui double.
    expect(score(seance(1, 0.1, 10, 12), seance(15, 2.9, 1, 20), seance(20, 2.9, 1, 20))).toBe(31);
    const stable = [1, 4, 8, 11, 15, 18, 22, 25].map((jours) => seance(jours, 6));
    const double = [1, 4, 8, 11, 15, 18, 22, 25].map((jours) => seance(jours, jours < 14 ? 12 : 6));
    expect((score(...double) ?? 0) - (score(...stable) ?? 0)).toBe(3);
  });

  it('Recovery Index : deux minutes de sommeil valent 22 points, et l’indice va de 5 à 72', () => {
    const avec = (champs: Partial<BilanIndex>, sorties?: SortieIntelligence[]) =>
      lire({
        bilans: bilans.map((bilan) => (bilan.date === JOUR ? { ...bilan, ...champs } : bilan)),
        ...(sorties ? { sorties } : {}),
      }).recuperation.valeur;
    expect([avec({}), avec({ sommeilMin: 419 })]).toEqual([37, 15]);
    expect(avec({ fatigue: 2, sommeilMin: 450, qualiteSommeil: 5 })).toBe(72);
    expect(avec({ fatigue: 5, sommeilMin: 300, qualiteSommeil: 1 }, chaqueJour)).toBe(5);
  });

  it('Adaptive Training : avec une fatigue de 4, la règle 2 l’emporte et les séances manquées ne sont plus citées', () => {
    const { adaptation } = lire({ bilans: bilans.map((b) => (b.date === JOUR ? { ...b, fatigue: 4 } : b)) });
    expect([adaptation.code, adaptation.facteurs]).toEqual(['recuperer', ['fatigue-declaree-forte']]);
  });

  it('Digital Athlete : 100 km en 28 jours à 6:31 par km, « début de pratique »', () => {
    expect([niveauPratique(100_000, 12, 391), niveauPratique(100_000, 12, 390)]).toEqual(['debutant', 'regulier']);
  });

  it('Risk Monitor : le signal de monotonie dit son calcul, pas que des charges de 120 à 480 se ressemblent', () => {
    const signal = signauxPrudents({ ...risque, fatigueDeclaree: null }).find(
      ({ code }) => code === 'monotonie-elevee',
    );
    expect(signal?.texte).toContain('au moins deux fois leur écart type');
    expect(signal?.texteEn).toContain('at least twice their standard deviation');
    const egales = mesurerRisque(
      chaqueJour.map((s) => ({ ...s, dureeS: 1800 })),
      JOUR,
    );
    expect(egales.monotonie).toBeNull();
  });
});
