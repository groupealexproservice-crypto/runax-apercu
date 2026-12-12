'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { validerSortie, type SaisieSortie, type OrigineSortie } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie, definirPartage, modifierSortie, supprimerSortie, type Partage } from '@/lib/serveur/journal';
import { autoriser } from '@/lib/serveur/limitation';
import { usagerCourant } from '@/lib/serveur/vue';
import { caseCochee, erreursPar, MESSAGE_CORRIGER, texteDe, type EtatForm } from './formulaire';

const UNE_HEURE = 60 * 60 * 1000;
const SORTIES_PAR_HEURE = 100;

function saisieDe(formData: FormData): SaisieSortie {
  return {
    date: texteDe(formData, 'date'),
    type: texteDe(formData, 'type'),
    titre: texteDe(formData, 'titre'),
    distance: texteDe(formData, 'distance'),
    duree: texteDe(formData, 'duree'),
    denivele: texteDe(formData, 'denivele'),
    notes: texteDe(formData, 'notes'),
  };
}

/** Crée ou modifie une sortie selon la présence de `sortieId`, puis ouvre la sortie. */
async function enregistrer(formData: FormData, origine: OrigineSortie): Promise<EtatForm | { id: string }> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour enregistrer une sortie.' };
  const validation = validerSortie(saisieDe(formData), dateDuJour(new Date()));
  if (!validation.ok) return { erreurs: erreursPar(validation.erreurs), message: MESSAGE_CORRIGER };

  const sortieId = texteDe(formData, 'sortieId');
  try {
    if (sortieId !== '') {
      await modifierSortie(usager.id, sortieId, validation.valeur);
      return { id: sortieId };
    }
    if (!autoriser(`sortie:${usager.id}`, SORTIES_PAR_HEURE, UNE_HEURE)) {
      return { message: 'Vous avez enregistré beaucoup de sorties en peu de temps. Réessayez plus tard.' };
    }
    return { id: await creerSortie(usager.id, validation.valeur, origine) };
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
}

export async function enregistrerSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const resultat = await enregistrer(formData, 'saisie');
  if ('id' in resultat) {
    revalidatePath('/mon-espace/sorties');
    redirect(`/mon-espace/sorties/${resultat.id}`);
  }
  return resultat;
}

/** Enregistre le résumé d'un fichier importé (FIT, GPX ou TCX) : seuls les chiffres et la date sont gardés. */
export async function enregistrerImport(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const resultat = await enregistrer(formData, 'fichier');
  if ('id' in resultat) {
    revalidatePath('/mon-espace/sorties');
    redirect(`/mon-espace/sorties/${resultat.id}`);
  }
  return resultat;
}

export async function supprimerMaSortie(formData: FormData): Promise<void> {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/mon-espace/sorties');
  const sortieId = texteDe(formData, 'sortieId');
  try {
    await supprimerSortie(usager.id, sortieId);
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/mon-espace/sorties');
  revalidatePath('/communaute');
  redirect('/mon-espace/sorties');
}

export async function changerPartage(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour modifier le partage.' };
  const sortieId = texteDe(formData, 'sortieId');
  const partage: Partage = texteDe(formData, 'partage') === 'membres' ? 'membres' : 'prive';
  try {
    await definirPartage(usager.id, sortieId, partage, caseCochee(formData, 'consentement'));
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { erreurs: { consentement: erreur.message }, message: erreur.message };
    throw erreur;
  }
  revalidatePath(`/mon-espace/sorties/${sortieId}`);
  revalidatePath('/communaute');
  return {
    reussi: true,
    message:
      partage === 'membres'
        ? 'Sortie partagée avec les membres dans le fil de la communauté.'
        : 'Sortie retirée du fil. Elle reste visible seulement dans votre journal.',
  };
}
