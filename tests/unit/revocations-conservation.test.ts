/**
 * Une seule règle de conservation (SEC-P0-B). Les mêmes situations sont jouées dans la recette en jours
 * (simulation-conservation.ts) et dans le calcul sur un journal signé (echeance.ts) : même verdict, le plus prudent.
 * Un seul retrait, à J0. Données fictives. Tableau des écarts d'origine : docs/operations/sec-p0b-support-et-conservation.md.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { calculerEcheance, type SituationJournal } from '@/lib/serveur/revocations/echeance';
import { deriverCles, empreinteEntree, type EntreeRevocation } from '@/lib/serveur/revocations/journal';
import { simulerConservation, type CasConservation } from '@/lib/serveur/revocations/simulation-conservation';

const HEURE = 60 * 60 * 1000;
const JOUR = 24 * HEURE;
const J0 = Date.parse('2026-06-01T10:00:00.000Z');
const cles = deriverCles(Buffer.alloc(32, 5));
const RETRAIT = 2;

interface Situation {
  /** Aujourd'hui, en jours depuis le retrait. */
  jour: number;
  /** Jour de l'entrée signée que l'ancre désigne ; null : aucune ancre. */
  ancre: number | null;
  /** Le texte de l'ancre porte une autre date que l'entrée signée. */
  ancreRedatee: boolean;
  /** `prise` 0 : le jour du retrait, sans savoir dans quel ordre. `fin` null : fin de restaurabilité inconnue. */
  copies: { prise: number; fin: number | null; horsSite?: boolean }[];
  margeJours: number;
  inventaireComplet: boolean;
  sauvegardesInterrompues: boolean;
  repriseEnCours: boolean;
  finaliteJuridiqueLevee: boolean;
  preuvesEnAttente: boolean;
  suiteComplete: boolean;
}

/** Rien ne s'oppose à l'échéance : la seule copie contient déjà le retrait. */
const LIBRE: Situation = {
  jour: 36,
  ancre: 36,
  ancreRedatee: false,
  copies: [{ prise: 3, fin: null }],
  margeJours: 5,
  inventaireComplet: true,
  sauvegardesInterrompues: false,
  repriseEnCours: false,
  finaliteJuridiqueLevee: true,
  preuvesEnAttente: false,
  suiteComplete: true,
};

type Verdict = 'garder' | 'envisageable';

const enJours = (s: Situation): CasConservation => ({
  jour: s.jour,
  margeJours: s.margeJours,
  inventaireComplet: s.inventaireComplet,
  copies: s.copies.map((c) => ({ prise: c.prise, finRestaurabilite: c.fin, horsSite: c.horsSite ?? false })),
  sauvegardesInterrompues: s.sauvegardesInterrompues,
  repriseEnCours: s.repriseEnCours,
  finaliteJuridiqueLevee: s.finaliteJuridiqueLevee,
  preuvesEnAttente: s.preuvesEnAttente,
  pointSigneValide: true,
  suiteComplete: s.suiteComplete,
  ancre: s.ancre === null ? null : { jour: s.ancre, authentifiee: !s.ancreRedatee },
  clesRequises: ['K1'],
  clesDisponibles: ['K1'],
});

/** Ouverture (1) à J-50, retrait (2) à J0, puis l'entrée de l'ancre (3). */
function journal(jourAncre: number): EntreeRevocation[] {
  const entrees: EntreeRevocation[] = [];
  for (const [type, jour] of [
    ['ouverture', -50],
    ['sante', 0],
    ['battement', jourAncre],
  ] as const) {
    const avant = entrees.at(-1);
    const numero = entrees.length + 1;
    const corps = {
      id: `e${numero}`,
      numero,
      type,
      compte: 'c'.repeat(64),
      objet: 'd'.repeat(64),
      le: new Date(J0 + jour * JOUR).toISOString(),
      precedente: avant?.empreinte ?? '',
      finLot: numero,
    };
    entrees.push({ ...corps, empreinte: empreinteEntree(cles, corps) });
  }
  return entrees;
}

const instant = (jour: number, heure = 0) => {
  const quand = new Date(J0 + jour * JOUR + heure * HEURE);
  return Number.isNaN(quand.getTime()) ? '' : quand.toISOString();
};

function surLeJournal(s: Situation): SituationJournal {
  const entrees = journal(s.ancre ?? s.jour);
  const { numero, empreinte, le } = entrees.at(-1)!;
  return {
    entrees: s.suiteComplete ? entrees : entrees.filter((e) => e.numero !== RETRAIT),
    enAttente: s.preuvesEnAttente ? 1 : 0,
    copies: s.copies.map((c, i) => ({
      nom: `copie-${i}`,
      // Le jour du retrait, l'ordre est inconnu : l'inventaire ne sait pas dire où en était son journal.
      tete: c.prise === 0 ? null : c.prise < 0 ? 1 : RETRAIT,
      priseLe: instant(c.prise, 1),
      finRestaurabilite: c.fin === null ? null : instant(c.fin, 1),
      horsSite: c.horsSite ?? false,
    })),
    inventaireAtteste: s.inventaireComplet,
    sauvegardesInterrompues: s.sauvegardesInterrompues,
    finaliteJuridiqueLevee: s.finaliteJuridiqueLevee,
    gel: s.repriseEnCours ? 'reprise' : null,
    ancre: s.ancre === null ? null : { numero, empreinte, le: s.ancreRedatee ? instant(s.jour, 2) : le },
    margeJours: s.margeJours,
    maintenant: new Date(J0 + s.jour * JOUR + 8 * HEURE),
  };
}

const situations: [nom: string, change: Partial<Situation>, attendu: Verdict][] = [
  ['rien ne s’y oppose', {}, 'envisageable'],
  ['copie antérieure, fin et marge passées', { copies: [{ prise: -1, fin: 30 }] }, 'envisageable'],
  ['ancre de la veille', { ancre: 35 }, 'garder'],
  ['ancre vieille de trente jours', { ancre: 6 }, 'garder'],
  ['ancre redatée : son texte ne dit pas la date signée', { ancre: 6, ancreRedatee: true }, 'garder'],
  ['ancre future', { ancre: 40 }, 'garder'],
  ['aucune ancre', { ancre: null }, 'garder'],
  ['copie antérieure de fin inconnue', { copies: [{ prise: -1, fin: null }] }, 'garder'],
  ['copie antérieure encore restaurable', { copies: [{ prise: -1, fin: 50 }] }, 'garder'],
  ['copie antérieure, marge non écoulée', { copies: [{ prise: -1, fin: 33 }] }, 'garder'],
  ['copie hors site antérieure', { copies: [{ prise: -24, fin: null, horsSite: true }] }, 'garder'],
  ['copie du jour même, ordre inconnu', { copies: [{ prise: 0, fin: 50 }] }, 'garder'],
  ['copie dont la fin précède la prise', { copies: [{ prise: 5, fin: 3 }] }, 'garder'],
  ['copie datée du futur', { copies: [{ prise: 60, fin: null }] }, 'garder'],
  ['copie sans date', { copies: [{ prise: Number.NaN, fin: null }] }, 'garder'],
  ['aucune copie connue', { copies: [] }, 'garder'],
  ['inventaire non attesté', { inventaireComplet: false }, 'garder'],
  ['sauvegardes interrompues', { sauvegardesInterrompues: true }, 'garder'],
  ['reprise en cours', { repriseEnCours: true }, 'garder'],
  ['finalité juridique non levée', { finaliteJuridiqueLevee: false }, 'garder'],
  ['preuves encore en attente en base', { preuvesEnAttente: true }, 'garder'],
  ['suite trouée', { suiteComplete: false }, 'garder'],
  ['retrait de dix jours, copie déjà finie', { jour: 10, ancre: 10, copies: [{ prise: -1, fin: 1 }] }, 'garder'],
  ['trente-cinq jours, bornes comprises', { jour: 35, ancre: 35 }, 'garder'],
  ['marge ramenée à zéro', { margeJours: 0, copies: [{ prise: -1, fin: 35 }] }, 'garder'],
  ['marge illisible', { margeJours: Number.NaN }, 'garder'],
];

describe('conservation : une seule règle, la plus prudente', () => {
  it.each(situations)('%s', (_, change, attendu) => {
    const s = { ...LIBRE, ...change };
    const verdict = (libre: boolean): Verdict => (libre ? 'envisageable' : 'garder');
    expect({
      simulation: verdict(simulerConservation(enJours(s)).resultat.startsWith('échéance envisageable')),
      journal: verdict(calculerEcheance(cles, surLeJournal(s)).jusqua >= RETRAIT),
    }).toEqual({ simulation: attendu, journal: attendu });
  });

  it('les deux modules appellent la même règle, rien n’y efface, et aucun écran, commande ou tâche ne s’en sert', () => {
    const racine = path.resolve(import.meta.dirname, '../..');
    const appelants: string[] = [];
    for (const dossier of ['app', 'components', 'lib', 'scripts']) {
      for (const nom of readdirSync(path.join(racine, dossier), { recursive: true, encoding: 'utf8' })) {
        if (!/\.(ts|tsx|mjs|js)$/.test(nom)) continue;
        const texte = readFileSync(path.join(racine, dossier, nom), 'utf8');
        if (/motifsDeGarder|simulerConservation/.test(texte)) appelants.push(path.basename(nom));
        if (/revocations\/(conservation|simulation-conservation)\.ts$/.test(nom))
          expect(texte).not.toMatch(/supprimer|unlink|\brm\(|node:fs|depots/);
      }
    }
    expect(appelants.sort()).toEqual(['conservation.ts', 'echeance.ts', 'simulation-conservation.ts']);
  });
});
