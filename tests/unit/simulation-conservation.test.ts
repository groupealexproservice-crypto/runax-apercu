import { describe, expect, it } from 'vitest';
import { simulerConservation, type CasConservation } from '@/lib/serveur/revocations/simulation-conservation';

const exemple: CasConservation = {
  jour: 36,
  margeJours: 5,
  inventaireComplet: true,
  copies: [{ prise: -1, finRestaurabilite: 30, horsSite: false }],
  sauvegardesInterrompues: false,
  repriseEnCours: false,
  finaliteJuridiqueLevee: true,
  preuvesEnAttente: false,
  pointSigneValide: true,
  suiteComplete: true,
  ancre: { jour: 36, authentifiee: true },
  clesRequises: ['K1', 'K2', 'K3'],
  clesDisponibles: ['K1', 'K2', 'K3'],
};

const examen = 'échéance envisageable (simulation seulement)';
const refus = 'refuser preuve';
const garde = 'conserver';
const date = (jour: number) => ({ jour, ancre: { jour, authentifiee: true } });
const cas: [string, Partial<CasConservation>, string, number | null, string][] = [
  ['J29', date(29), garde, 29, 'copie restaurable'],
  ['J30 inclus', date(30), garde, 30, 'copie restaurable'],
  ['J35 inclus', date(35), garde, 35, 'marge non écoulée'],
  ['J36 avec rotation K1 → K2 → K3', {}, examen, 36, 'réexamen humain uniquement'],
  [
    'copie de 60 jours',
    { copies: [{ prise: -24, finRestaurabilite: null, horsSite: true }] },
    garde,
    36,
    'copie externe restaurable',
  ],
  ['copie externe non recensée', { inventaireComplet: false }, garde, 36, 'inventaire incomplet'],
  ['inventaire vide non confirmé', { inventaireComplet: false, copies: [] }, garde, 36, 'inventaire incomplet'],
  ['sauvegardes interrompues', { sauvegardesInterrompues: true }, garde, 36, 'sauvegardes interrompues'],
  ['reprise active', { repriseEnCours: true }, garde, 36, 'reprise en cours'],
  ['ancre avant retrait', { ancre: { jour: -1, authentifiee: true } }, refus, -1, 'intervalle non couvert'],
  ['ancre absente', { ancre: null }, refus, null, 'ancre absente, altérée ou future'],
  ['ancre altérée', { ancre: { jour: 36, authentifiee: false } }, refus, null, 'ancre absente, altérée ou future'],
  ['K1 nécessaire', { clesDisponibles: ['K2', 'K3'] }, refus, null, 'clé nécessaire indisponible'],
  ['horloge reculée', { jour: 34 }, refus, null, 'ancre absente, altérée ou future'],
  ['preuve tronquée', { suiteComplete: false }, refus, null, 'attestation ou suite non vérifiable'],
  ['point non authentifié', { pointSigneValide: false }, refus, null, 'attestation ou suite non vérifiable'],
  ['décision juridique en attente', { finaliteJuridiqueLevee: false }, garde, 36, 'finalité juridique à valider'],
  ['marge configurable', { margeJours: 10 }, garde, 36, 'marge non écoulée'],
  ['copie à J0', { copies: [{ prise: 0, finRestaurabilite: 50, horsSite: false }] }, garde, 36, 'copie restaurable'],
  [
    'dates contradictoires',
    { copies: [{ prise: 5, finRestaurabilite: 3, horsSite: false }] },
    refus,
    null,
    'chronologie de copie incohérente',
  ],
  // Règle commune avec echeance.ts : ce que cette recette acceptait seule.
  ['inventaire attesté, mais vide', { copies: [] }, garde, 36, 'aucune copie connue'],
  ['preuves en attente en base', { preuvesEnAttente: true }, garde, 36, 'des preuves attendent encore en base'],
  ['marge de quatre jours', { margeJours: 4 }, refus, null, 'durée ou marge plus courte que l’hypothèse'],
  [
    'retrait de vingt jours, copie finie le premier',
    { ...date(20), copies: [{ prise: -1, finRestaurabilite: 1, horsSite: false }] },
    garde,
    20,
    'durée minimale non écoulée',
  ],
  ['ancre de la veille', { ancre: { jour: 35, authentifiee: true } }, refus, 35, 'intervalle non couvert'],
];

describe('SEC-P0-B — simulation sans purge, J30 + 5 est un exemple', () => {
  it.each(cas)('%s', (_, donnees, resultat, borneIndependante, raison) => {
    expect(simulerConservation({ ...exemple, ...donnees })).toEqual({ resultat, borneIndependante, raison });
  });
});
