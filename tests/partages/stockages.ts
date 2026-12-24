/**
 * Stockages de test partagés : une même suite de tests tourne sur le fichier JSON (tests/unit) et sur PostgreSQL
 * (tests/postgres). Les comptes créés par les suites sont identifiables comme comptes de test.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import type { UsagerStocke } from '@/lib/serveur/modele';
import { creerMagasin } from '@/lib/serveur/stockage';

export interface StockageDeTest {
  stockage: Stockage;
  fermer(): Promise<void>;
}

export type FabriqueStockage = () => Promise<StockageDeTest>;

/** Fichier JSON dans un dossier temporaire, supprimé à la fermeture. */
export async function stockageJsonDeTest(): Promise<StockageDeTest> {
  const dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-stockage-'));
  return {
    stockage: creerStockageJson(creerMagasin(dossier)),
    fermer: () => rm(dossier, { recursive: true, force: true }),
  };
}

/** Pays déclaré et âge minimal vérifié d'un compte de test (inscription au Québec). */
export const QUEBEC = { pays: 'CA-QC', ageMinimum: 14 } as const;

/** Compte de test : pseudo « test-… », adresse en example.test, mot de passe jamais utilisé. */
export function usagerDeTest(id: string, pseudo = `test-${id}`, creeLe = '2026-12-12T15:00:00.000Z'): UsagerStocke {
  return {
    id,
    pseudo,
    pseudoNormalise: pseudo.toLowerCase(),
    prenom: '',
    courriel: `${id}@example.test`,
    motDePasse: 'non-utilisé',
    profilPublic: false,
    biographie: '',
    creeLe,
    politiqueVersion: '2026-12-12',
    consentementLe: creeLe,
    courrielVerifieLe: creeLe,
    langue: 'fr',
    ...QUEBEC,
    courrielEnAttente: null,
    courrielEnAttenteLe: null,
    secondFacteurSecret: null,
    secondFacteurCodes: null,
    secondFacteurActiveLe: null,
    secondFacteurDernierPas: null,
  };
}

/** Une course de test, telle qu'une saisie validée la décrit. */
export const COURSE = { sport: 'course', terrain: null } as const;

/** Une course à pied qui n'en répète aucune autre : ce que les calculs du journal attendent de chaque sortie. */
export const COURUE = { sport: 'course', doublonDe: null } as const;

/** Champs d'une sortie écrite à la main : aucune heure, aucune source (migration 0021). */
export const SAISIE_MAIN = {
  ...COURSE,
  debutLe: null,
  fuseau: null,
  sourceExterne: null,
  identifiantExterne: null,
  versionSource: null,
  chiffresCorriges: false,
  distincte: false,
} as const;

/** Insère des comptes de test dans le stockage, dans une seule transaction. */
export async function insererUsagers(stockage: Stockage, ...usagers: UsagerStocke[]): Promise<void> {
  await stockage.transaction(async (d) => {
    for (const usager of usagers) await d.usagers.inserer(usager);
  });
}
