'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { validerSortie, type OrigineSortie, type SaisieSortie } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie, definirPartage, modifierSortie, supprimerSortie, type Partage } from '@/lib/serveur/journal';
import { autoriser } from '@/lib/serveur/limitation';
import { usagerCourant } from '@/lib/serveur/vue';
import { caseCochee, erreursPar, texteDe, valeursDe, type EtatForm } from './formulaire';

const UNE_HEURE = 60 * 60 * 1000;
const SORTIES_PAR_HEURE = 100;
const CHAMPS_SORTIE = ['sortieId', 'date', 'type', 'titre', 'distance', 'duree', 'denivele', 'notes'] as const;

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

/** Nombre entier lu dans un champ caché, ou null. Les bornes sont vérifiées côté serveur (frequencesGardables). */
function entierOuNul(formData: FormData, nom: string): number | null {
  const brut = texteDe(formData, nom).trim();
  if (!/^\d{1,3}$/.test(brut)) return null;
  return Number(brut);
}

/**
 * Crée ou modifie une sortie (selon la présence de `sortieId`). Renvoie l'identifiant ou l'état d'erreur. Messages
 * dans la langue de la page qui envoie le formulaire (messages/*.json, « run ») : l'import d'une sortie, la nouvelle
 * sortie et sa modification, dans Mon espace, sont traduits.
 */
async function enregistrer(formData: FormData, origine: OrigineSortie): Promise<EtatForm | { id: string }> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const usager = await usagerCourant();
  if (!usager) return { message: t('run.save.signIn') };
  const valeurs = valeursDe(formData, CHAMPS_SORTIE);
  const validation = validerSortie(saisieDe(formData), dateDuJour(new Date()), langue);
  if (!validation.ok) return { erreurs: erreursPar(validation.erreurs), message: t('forms.fixFields'), valeurs };

  const sortieId = texteDe(formData, 'sortieId');
  try {
    if (sortieId !== '') {
      await modifierSortie(usager.id, sortieId, validation.valeur);
      return { id: sortieId };
    }
    if (!(await autoriser(`sortie:${usager.id}`, SORTIES_PAR_HEURE, UNE_HEURE))) {
      return { message: t('run.save.rateLimited'), valeurs };
    }
    // Fréquence cardiaque : seulement pour un fichier importé ; creerSortie la garde seulement avec l'accord « sante ».
    const frequences =
      origine === 'fichier'
        ? { fcMoyenne: entierOuNul(formData, 'fcMoyenne'), fcMax: entierOuNul(formData, 'fcMax') }
        : undefined;
    return { id: await creerSortie(usager.id, validation.valeur, origine, undefined, frequences) };
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
    throw erreur;
  }
}

export async function enregistrerSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const resultat = await enregistrer(formData, 'saisie');
  if ('id' in resultat) {
    revalidatePath('/mon-espace/sorties');
    redirect(await adresseDansLaLangue(`/mon-espace/sorties/${resultat.id}`));
  }
  return resultat;
}

/**
 * Enregistre le résumé d'un fichier importé (FIT, GPX ou TCX) : seuls les chiffres, la date et le titre sont gardés,
 * plus la fréquence cardiaque moyenne et maximale si la personne a donné son accord « sante ». La page de la sortie,
 * dans Mon espace, est traduite : depuis l'import en anglais, la redirection mène à sa page anglaise.
 */
export async function enregistrerImport(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const resultat = await enregistrer(formData, 'fichier');
  if ('id' in resultat) {
    revalidatePath('/mon-espace/sorties');
    redirect(await adresseDansLaLangue(`/mon-espace/sorties/${resultat.id}`));
  }
  return resultat;
}

/** Supprime une sortie du journal, puis revient au journal, dans la langue de la page. */
export async function supprimerMaSortie(formData: FormData): Promise<void> {
  const usager = await usagerCourant();
  if (!usager) redirect(await adresseDansLaLangue('/compte/connexion?suite=/mon-espace/sorties'));
  try {
    await supprimerSortie(usager.id, texteDe(formData, 'sortieId'));
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/mon-espace/sorties');
  revalidatePath('/communaute');
  redirect(await adresseDansLaLangue('/mon-espace/sorties'));
}

/** Change la visibilité d'une sortie ; messages dans la langue de la page (messages/*.json, « run.share »). */
export async function changerPartage(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const usager = await usagerCourant();
  if (!usager) return { message: t('run.share.signIn') };
  const sortieId = texteDe(formData, 'sortieId');
  const partage: Partage = texteDe(formData, 'partage') === 'membres' ? 'membres' : 'prive';
  const valeurs = { partage };
  try {
    await definirPartage(usager.id, sortieId, partage, caseCochee(formData, 'consentement'));
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) {
      const message = erreur.dans(langue);
      return { erreurs: { consentement: message }, message, valeurs };
    }
    throw erreur;
  }
  revalidatePath(`/mon-espace/sorties/${sortieId}`);
  revalidatePath('/communaute');
  return {
    reussi: true,
    message: partage === 'membres' ? t('run.share.shared') : t('run.share.unshared'),
    valeurs,
  };
}
