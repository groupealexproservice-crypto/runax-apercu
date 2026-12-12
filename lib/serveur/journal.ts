/**
 * Journal personnel : sorties saisies ou importées, partage consenti. Chaque fonction vérifie que la sortie
 * appartient bien à la personne désignée par l'appelant.
 */

import { randomUUID } from 'node:crypto';
import { indicateurs, libelleType, peutPartager, type OrigineSortie, type SortieValidee } from '@/lib/domain/sorties';
import { ErreurMetier } from './erreurs';
import { magasin } from './magasin';
import type { Donnees, SortieStockee } from './modele';

export type Partage = 'prive' | 'membres';

export interface SortieJournal {
  id: string;
  date: string;
  type: string;
  typeLibelle: string;
  titre: string;
  distanceM: number;
  dureeS: number;
  deniveleM: number | null;
  notes: string;
  origine: OrigineSortie;
  partage: Partage;
  partageLe: string | null;
  masquee: boolean;
  allure: string;
  vitesseKmh: number | null;
  nbBravos: number;
  nbCommentaires: number;
}

function versJournal(s: SortieStockee): SortieJournal {
  const ind = indicateurs(s.distanceM, s.dureeS);
  return {
    id: s.id,
    date: s.date,
    type: s.type,
    typeLibelle: libelleType(s.type),
    titre: s.titre,
    distanceM: s.distanceM,
    dureeS: s.dureeS,
    deniveleM: s.deniveleM,
    notes: s.notes,
    origine: s.origine,
    partage: s.partage,
    partageLe: s.partageLe,
    masquee: s.masquee,
    allure: ind.allure,
    vitesseKmh: ind.vitesseKmh,
    nbBravos: s.bravos.length,
    nbCommentaires: s.commentaires.length,
  };
}

function parDateDecroissante(a: SortieStockee, b: SortieStockee): number {
  return b.date.localeCompare(a.date) || b.creeLe.localeCompare(a.creeLe);
}

function sortieDeUsager(d: Donnees, usagerId: string, sortieId: string): SortieStockee {
  const sortie = d.sorties.find((s) => s.id === sortieId && s.auteurId === usagerId);
  if (!sortie) throw new ErreurMetier('Cette sortie est introuvable.');
  return sortie;
}

export async function journalDe(usagerId: string): Promise<SortieJournal[]> {
  const d = await magasin.lire();
  return d.sorties
    .filter((s) => s.auteurId === usagerId)
    .sort(parDateDecroissante)
    .map(versJournal);
}

export async function sortieDeJournal(usagerId: string, sortieId: string): Promise<SortieJournal | null> {
  const d = await magasin.lire();
  const sortie = d.sorties.find((s) => s.id === sortieId && s.auteurId === usagerId);
  return sortie ? versJournal(sortie) : null;
}

export async function creerSortie(usagerId: string, valeur: SortieValidee, origine: OrigineSortie): Promise<string> {
  const id = randomUUID();
  const maintenant = new Date().toISOString();
  await magasin.transaction((d) => {
    d.sorties.push({
      id,
      auteurId: usagerId,
      date: valeur.date,
      type: valeur.type,
      titre: valeur.titre,
      distanceM: valeur.distanceM,
      dureeS: valeur.dureeS,
      deniveleM: valeur.deniveleM,
      notes: valeur.notes,
      origine,
      partage: 'prive',
      partageLe: null,
      bravos: [],
      commentaires: [],
      masquee: false,
      creeLe: maintenant,
      modifieLe: maintenant,
    });
  });
  return id;
}

export async function modifierSortie(usagerId: string, sortieId: string, valeur: SortieValidee): Promise<void> {
  await magasin.transaction((d) => {
    const sortie = sortieDeUsager(d, usagerId, sortieId);
    sortie.date = valeur.date;
    sortie.type = valeur.type;
    sortie.titre = valeur.titre;
    sortie.distanceM = valeur.distanceM;
    sortie.dureeS = valeur.dureeS;
    sortie.deniveleM = valeur.deniveleM;
    sortie.notes = valeur.notes;
    sortie.modifieLe = new Date().toISOString();
  });
}

/**
 * Supprime la sortie et ses réactions. Les signalements qui la visaient, ou visaient un de ses commentaires,
 * sont marqués comme sans objet : l'équipe ne voit plus le contenu.
 */
export async function supprimerSortie(usagerId: string, sortieId: string): Promise<void> {
  await magasin.transaction((d) => {
    const sortie = sortieDeUsager(d, usagerId, sortieId);
    const commentaires = new Set(sortie.commentaires.map((c) => c.id));
    d.sorties = d.sorties.filter((s) => s.id !== sortieId);
    for (const g of d.signalements) {
      const vise =
        (g.cibleType === 'sortie' && g.cibleId === sortieId) ||
        (g.cibleType === 'commentaire' && commentaires.has(g.cibleId));
      if (vise) g.cibleSupprimee = true;
    }
  });
}

/**
 * Partage avec les membres : exige la case de consentement, et refuse les sorties qui ne peuvent pas être partagées
 * (origine Strava). Retirer la sortie du fil ne supprime rien : elle reste dans le journal, et ses réactions
 * ne sont plus visibles tant qu'elle n'est pas repartagée.
 */
export async function definirPartage(
  usagerId: string,
  sortieId: string,
  partage: Partage,
  consenti: boolean,
): Promise<void> {
  await magasin.transaction((d) => {
    const sortie = sortieDeUsager(d, usagerId, sortieId);
    if (partage === 'prive') {
      sortie.partage = 'prive';
      sortie.partageLe = null;
      return;
    }
    if (!consenti) {
      throw new ErreurMetier('Cochez la case pour confirmer le partage de cette sortie avec les membres.');
    }
    if (!peutPartager(sortie.origine)) {
      throw new ErreurMetier('Cette sortie ne peut pas être partagée avec les membres.');
    }
    if (sortie.partage !== 'membres') {
      sortie.partage = 'membres';
      sortie.partageLe = new Date().toISOString();
    }
  });
}
