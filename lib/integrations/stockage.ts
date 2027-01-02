/**
 * Liaisons partenaires, hors du journal. Le schéma PostgreSQL n’accepte encore que le connecteur d’essai :
 * ces liaisons restent dans un fichier local, jamais présentées comme une connexion réelle en production.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Partenaire } from './partenaires';

export interface LiaisonPartenaire {
  usagerId: string;
  partenaire: Partenaire;
  compteExterne: string;
  statut: 'active' | 'retiree';
  consentementLe: string;
  retireeLe: string | null;
  retireePar: 'personne' | 'source' | null;
  jetonAcces: string;
  jetonRenouvellement: string;
  expireLe: string;
}

export interface AttenteOauth {
  etat: string;
  usagerId: string;
  partenaire: Partenaire;
  verificateur: string;
  creeLe: string;
}

interface FichierLiaisons {
  liaisons: LiaisonPartenaire[];
  attentes: AttenteOauth[];
  evenements: string[];
}

const memoire: { courant: FichierLiaisons | null } = { courant: null };

function dossier(): string {
  return process.env.RUNAX_DATA_DIR?.trim() || '.donnees';
}

function chemin(): string {
  return join(dossier(), 'partenaires-connecteurs.json');
}

function vide(): FichierLiaisons {
  return { liaisons: [], attentes: [], evenements: [] };
}

function lire(): FichierLiaisons {
  if (memoire.courant) return memoire.courant;
  try {
    const brut = JSON.parse(readFileSync(chemin(), 'utf8')) as FichierLiaisons;
    memoire.courant = {
      liaisons: Array.isArray(brut.liaisons) ? brut.liaisons : [],
      attentes: Array.isArray(brut.attentes) ? brut.attentes : [],
      evenements: Array.isArray(brut.evenements) ? brut.evenements : [],
    };
  } catch {
    memoire.courant = vide();
  }
  return memoire.courant;
}

function ecrire(fichier: FichierLiaisons): void {
  memoire.courant = fichier;
  mkdirSync(dossier(), { recursive: true });
  writeFileSync(chemin(), JSON.stringify(fichier));
}

export function reinitialiserStockagePartenaires(): void {
  memoire.courant = vide();
}

export function garderAttente(attente: AttenteOauth): void {
  const fichier = lire();
  fichier.attentes = fichier.attentes.filter((a) => a.etat !== attente.etat);
  fichier.attentes.push(attente);
  ecrire(fichier);
}

export function prendreAttente(etat: string, maintenant: Date): AttenteOauth | null {
  const fichier = lire();
  const attente = fichier.attentes.find((a) => a.etat === etat) ?? null;
  fichier.attentes = fichier.attentes.filter((a) => a.etat !== etat);
  ecrire(fichier);
  if (!attente) return null;
  if (maintenant.getTime() - Date.parse(attente.creeLe) > 10 * 60_000) return null;
  return attente;
}

export function liaisonDe(usagerId: string, partenaire: Partenaire): LiaisonPartenaire | null {
  return lire().liaisons.find((l) => l.usagerId === usagerId && l.partenaire === partenaire) ?? null;
}

export function liaisonParCompte(partenaire: Partenaire, compteExterne: string): LiaisonPartenaire | null {
  return (
    lire().liaisons.find(
      (l) => l.partenaire === partenaire && l.compteExterne === compteExterne && l.statut === 'active',
    ) ?? null
  );
}

export function enregistrerLiaison(liaison: LiaisonPartenaire): void {
  const fichier = lire();
  const prise = fichier.liaisons.find(
    (l) => l.partenaire === liaison.partenaire && l.compteExterne === liaison.compteExterne && l.statut === 'active',
  );
  if (prise && prise.usagerId !== liaison.usagerId) {
    throw new Error('compte-deja-relie');
  }
  fichier.liaisons = fichier.liaisons.filter(
    (l) => !(l.usagerId === liaison.usagerId && l.partenaire === liaison.partenaire),
  );
  fichier.liaisons.push(liaison);
  ecrire(fichier);
}

export function retirerLiaison(
  usagerId: string,
  partenaire: Partenaire,
  retireePar: 'personne' | 'source',
  instant: Date,
): LiaisonPartenaire | null {
  const fichier = lire();
  const liaison = fichier.liaisons.find((l) => l.usagerId === usagerId && l.partenaire === partenaire);
  if (!liaison) return null;
  liaison.statut = 'retiree';
  liaison.retireeLe = instant.toISOString();
  liaison.retireePar = retireePar;
  liaison.jetonAcces = '';
  liaison.jetonRenouvellement = '';
  ecrire(fichier);
  return liaison;
}

export function evenementDejaVu(partenaire: Partenaire, evenementId: string): boolean {
  return lire().evenements.includes(`${partenaire}:${evenementId}`);
}

export function marquerEvenement(partenaire: Partenaire, evenementId: string): void {
  const fichier = lire();
  const cle = `${partenaire}:${evenementId}`;
  if (!fichier.evenements.includes(cle)) fichier.evenements.push(cle);
  ecrire(fichier);
}
