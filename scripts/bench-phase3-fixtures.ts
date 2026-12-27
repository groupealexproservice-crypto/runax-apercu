/**
 * OPS-III-04A: mesure locale uniquement, sans réseau, stockage ou utilisateur.
 * node --expose-gc --import ./scripts/chargeur-ts.mjs scripts/bench-phase3-fixtures.ts
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpus, availableParallelism, totalmem } from 'node:os';
import { performance } from 'node:perf_hooks';
import { assemblerIntelligenceEtContrat, type SortieIntelligence } from '@/lib/intelligence/moteur';
import { seancesAutorisees } from '@/lib/intelligence/filtres';
import { choisirEffortPrediction } from '@/lib/intelligence/prediction-course';
import { lireCanoniqueDepuisSeances } from '@/lib/science/adaptateurs';

const JOUR = '2026-12-26';
const DEBUT_EXCLUS = '2026-12-19';
const argv = process.argv.slice(2);
function option(nom: string, defaut: string): string {
  const prefixe = `--${nom}=`;
  return argv.find((a) => a.startsWith(prefixe))?.slice(prefixe.length) ?? defaut;
}
function entier(s: string, min: number, max: number): number {
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(`Entier attendu entre ${min} et ${max}`);
  return n;
}
const tailles = option('sizes', '0,100,1000,10000')
  .split(',')
  .map((s) => entier(s, 0, 100_000));
const mesures = entier(option('iterations', '100'), 1, 1000);
const echauffement = entier(option('warmups', '10'), 1, 1000);
const collecter = globalThis.gc;
if (!collecter) throw new Error('Lancer Node avec --expose-gc pour les mesures de heap');

function fixtures(n: number): SortieIntelligence[] {
  return Array.from({ length: n }, (_, i) => ({
    date: new Date(Date.parse(`${JOUR}T00:00:00Z`) - (i % 140) * 86_400_000).toISOString().slice(0, 10),
    distanceM: 4500 + (i % 1000),
    dureeS: (30 + (i % 10)) * 60,
    rpe: i % 13 === 0 ? null : 3 + (i % 6),
    doublonDe: i % 17 === 0 ? 'synthetique' : null,
    sport: i % 19 === 0 ? 'marche' : 'course',
    origine: i % 11 === 0 ? 'strava' : i % 3 === 0 ? 'fichier' : 'saisie',
  }));
}
function quantile(v: readonly number[], q: number): number {
  const tri = [...v].sort((a, b) => a - b);
  return tri[Math.max(0, Math.ceil(q * tri.length) - 1)]!;
}
const arrondi = (v: number) => Math.round(v * 1e6) / 1e6;
function mesurer(nom: string, operation: () => unknown) {
  const signature = JSON.stringify(operation());
  for (let i = 0; i < echauffement; i += 1) assert.equal(JSON.stringify(operation()), signature);
  collecter!();
  const avant = process.memoryUsage().heapUsed;
  let maxApresAppel = avant;
  const durees: number[] = [];
  for (let i = 0; i < mesures; i += 1) {
    const debut = performance.now();
    const lecture = operation();
    durees.push(performance.now() - debut);
    maxApresAppel = Math.max(maxApresAppel, process.memoryUsage().heapUsed);
    assert.equal(JSON.stringify(lecture), signature, `Résultat non déterministe : ${nom}`);
  }
  collecter!();
  const apres = process.memoryUsage().heapUsed;
  return {
    nom,
    p50Ms: arrondi(quantile(durees, 0.5)),
    p95Ms: arrondi(quantile(durees, 0.95)),
    minMs: arrondi(Math.min(...durees)),
    maxMs: arrondi(Math.max(...durees)),
    heapAvantOctets: avant,
    heapMaxEchantillonneOctets: maxApresAppel,
    heapApresGcOctets: apres,
    heapDeltaApresGcOctets: apres - avant,
  };
}

const git = (arg: string) => execFileSync('git', ['rev-parse', arg], { encoding: 'utf8' }).trim();
const resultat = {
  execution: {
    dateUtc: new Date().toISOString(),
    revision: git('HEAD'),
    arbre: git('HEAD^{tree}'),
    node: process.version,
    v8: process.versions.v8,
    plateforme: process.platform,
    architecture: process.arch,
    cpuModele: cpus()[0]?.model ?? 'inconnu',
    cpuDisponibles: availableParallelism(),
    ramHoteOctets: totalmem(),
    jourFixe: JOUR,
    mesures,
    echauffement,
    tailles,
    quantile: 'nearest-rank, par opération (pas une requête HTTP)',
    heap: 'heapUsed V8 avant mesure après GC, échantillonné après appel, après GC final ; pas un pic RSS',
  },
  cas: tailles.map((n) => {
    const sorties = fixtures(n);
    const entree = {
      aujourdhui: JOUR,
      sorties,
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: 10_000,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: null,
    };
    const retenues = seancesAutorisees(sorties, JOUR);
    const semaine = sorties.filter(
      (s) => s.date > DEBUT_EXCLUS && s.origine !== 'strava' && s.doublonDe === null && s.sport === 'course',
    );
    const connues = semaine.filter((s) => s.rpe !== null);
    const chargeAttendue = connues.length ? connues.reduce((t, s) => t + (s.rpe! * s.dureeS) / 60, 0) : null;
    const volumeAttendu = semaine.length ? semaine.reduce((t, s) => t + s.distanceM, 0) : null;
    const canonique = lireCanoniqueDepuisSeances(sorties, JOUR);
    const complet = assemblerIntelligenceEtContrat(entree);
    assert.equal(canonique.charge7.valeur, chargeAttendue);
    assert.equal(canonique.charge7.connues, connues.length);
    assert.equal(canonique.charge7.inconnues, semaine.length - connues.length);
    assert.equal(canonique.volume7.valeur, volumeAttendu);
    assert.equal(
      canonique.charge7.etat,
      semaine.length === 0
        ? 'vide'
        : connues.length === 0
          ? 'indisponible'
          : connues.length === semaine.length
            ? 'complete'
            : 'partielle',
    );
    assert.equal(complet.contrat.charge7.valeur, chargeAttendue);
    assert.equal(complet.contrat.charge7.etat, canonique.charge7.etat);
    assert.equal(complet.contrat.volume7.valeur, volumeAttendu);
    const selection = () =>
      choisirEffortPrediction(
        retenues.map((s) => ({ ...s })),
        [],
        JOUR,
      );
    return {
      entrees: n,
      retenuesIntelligence: retenues.length,
      retenues7: semaine.length,
      charge7: {
        valeur: canonique.charge7.valeur,
        etat: canonique.charge7.etat,
        connues: canonique.charge7.connues,
        inconnues: canonique.charge7.inconnues,
      },
      volume7: { valeur: canonique.volume7.valeur, etat: canonique.volume7.etat },
      score: { valeur: complet.contrat.score.valeur, etat: complet.contrat.score.etat },
      predictionS: complet.instantane.prediction.estimeS,
      operations: [
        mesurer('canonique-charge-volume', () => lireCanoniqueDepuisSeances(sorties, JOUR)),
        mesurer('assemblage-intelligence-contrat', () => assemblerIntelligenceEtContrat(entree)),
        mesurer('selection-effort-prediction-sur-courses-retenues', selection),
      ],
    };
  }),
};
console.log(JSON.stringify(resultat, null, 2));
