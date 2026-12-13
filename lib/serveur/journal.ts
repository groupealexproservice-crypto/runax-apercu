/**
 * Journal personnel : sorties saisies ou importées, partage consenti. Chaque fonction vérifie que la sortie
 * appartient bien à la personne désignée par l'appelant.
 */

import { randomUUID } from 'node:crypto';
import { indicateurs, libelleType, peutPartager, type OrigineSortie, type SortieValidee } from '@/lib/domain/sorties';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { SortieStockee } from './modele';
import { exigerAdresseConfirmee } from './securite-compte';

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

/** La sortie de cette personne, verrouillée jusqu'à la fin de la transaction. Introuvable si elle est à une autre. */
async function sortieDeUsager(d: Depots, usagerId: string, sortieId: string): Promise<SortieStockee> {
  const sortie = await d.sorties.parId(sortieId, { verrouiller: true });
  if (!sortie || sortie.auteurId !== usagerId) throw new ErreurMetier('Cette sortie est introuvable.');
  return sortie;
}

export async function journalDe(usagerId: string, options?: OptionsStockage): Promise<SortieJournal[]> {
  const sorties = await stockageDe(options).lire((d) => d.sorties.deAuteur(usagerId));
  return sorties.sort(parDateDecroissante).map(versJournal);
}

export async function sortieDeJournal(
  usagerId: string,
  sortieId: string,
  options?: OptionsStockage,
): Promise<SortieJournal | null> {
  const sortie = await stockageDe(options).lire((d) => d.sorties.parId(sortieId));
  return sortie && sortie.auteurId === usagerId ? versJournal(sortie) : null;
}

export async function creerSortie(
  usagerId: string,
  valeur: SortieValidee,
  origine: OrigineSortie,
  options?: OptionsStockage,
): Promise<string> {
  const id = randomUUID();
  const maintenant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await d.sorties.inserer({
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

export async function modifierSortie(
  usagerId: string,
  sortieId: string,
  valeur: SortieValidee,
  options?: OptionsStockage,
): Promise<void> {
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const sortie = await sortieDeUsager(d, usagerId, sortieId);
    await d.sorties.modifier(sortie.id, {
      date: valeur.date,
      type: valeur.type,
      titre: valeur.titre,
      distanceM: valeur.distanceM,
      dureeS: valeur.dureeS,
      deniveleM: valeur.deniveleM,
      notes: valeur.notes,
      modifieLe,
    });
  });
}

/**
 * Supprime la sortie et ses réactions. Les signalements qui la visaient, ou visaient un de ses commentaires,
 * sont marqués comme sans objet : l'équipe ne voit plus le contenu.
 */
export async function supprimerSortie(usagerId: string, sortieId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const sortie = await sortieDeUsager(d, usagerId, sortieId);
    await d.sorties.supprimer(sortie.id);
    await d.signalements.marquerCiblesSupprimees({
      sorties: [sortie.id],
      commentaires: sortie.commentaires.map((c) => c.id),
    });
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
  options?: OptionsStockage,
): Promise<void> {
  const instant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const sortie = await sortieDeUsager(d, usagerId, sortieId);
    if (partage === 'prive') {
      await d.sorties.definirPartage(sortie.id, 'prive', null);
      return;
    }
    if (!consenti) {
      throw new ErreurMetier('Cochez la case pour confirmer le partage de cette sortie avec les membres.');
    }
    if (!peutPartager(sortie.origine)) {
      throw new ErreurMetier('Cette sortie ne peut pas être partagée avec les membres.');
    }
    await exigerAdresseConfirmee(d, usagerId);
    if (sortie.partage !== 'membres') {
      await d.sorties.definirPartage(sortie.id, 'membres', instant);
    }
  });
}
