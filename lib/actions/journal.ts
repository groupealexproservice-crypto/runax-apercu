'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { validerSortie, type OrigineSortie, type SaisieSortie } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { lirePointsBruts } from '@/lib/domain/trace-stockee';
import { lireTours } from '@/lib/domain/tours';
import { lirePassages } from '@/lib/domain/passages';
import { estEmpreinteFichier } from '@/lib/domain/doublons';
import {
  creerSortie,
  definirPartage,
  modifierSortie,
  supprimerSortie,
  supprimerTrace,
  type Partage,
} from '@/lib/serveur/journal';
import { autoriser } from '@/lib/serveur/limitation';
import { usagerCourant } from '@/lib/serveur/vue';
import { caseCochee, erreursPar, MESSAGE_CORRIGER, texteDe, valeursDe, type EtatForm } from './formulaire';

const UNE_HEURE = 60 * 60 * 1000;
const SORTIES_PAR_HEURE = 100;
const CHAMPS_SORTIE = [
  'sortieId',
  'date',
  'type',
  'titre',
  'distance',
  'duree',
  'denivele',
  'notes',
  'ressenti',
  'rpe',
] as const;

function saisieDe(formData: FormData): SaisieSortie {
  return {
    date: texteDe(formData, 'date'),
    type: texteDe(formData, 'type'),
    titre: texteDe(formData, 'titre'),
    distance: texteDe(formData, 'distance'),
    duree: texteDe(formData, 'duree'),
    denivele: texteDe(formData, 'denivele'),
    notes: texteDe(formData, 'notes'),
    ressenti: texteDe(formData, 'ressenti'),
    rpe: texteDe(formData, 'rpe'),
  };
}

/** Nombre entier lu dans un champ caché, ou null. Les bornes sont vérifiées côté serveur (frequencesGardables). */
function entierOuNul(formData: FormData, nom: string): number | null {
  const brut = texteDe(formData, nom).trim();
  if (!/^\d{1,3}$/.test(brut)) return null;
  return Number(brut);
}

/** Crée ou modifie une sortie (selon la présence de `sortieId`). Renvoie l'identifiant ou l'état d'erreur. */
async function enregistrer(formData: FormData, origine: OrigineSortie): Promise<EtatForm | { id: string }> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour enregistrer une sortie.' };
  const valeurs = valeursDe(formData, CHAMPS_SORTIE);
  const validation = validerSortie(saisieDe(formData), dateDuJour(new Date()));
  if (!validation.ok) return { erreurs: erreursPar(validation.erreurs), message: MESSAGE_CORRIGER, valeurs };

  const sortieId = texteDe(formData, 'sortieId');
  try {
    if (sortieId !== '') {
      await modifierSortie(usager.id, sortieId, validation.valeur);
      return { id: sortieId };
    }
    if (!(await autoriser(`sortie:${usager.id}`, SORTIES_PAR_HEURE, UNE_HEURE))) {
      return { message: 'Vous avez enregistré beaucoup de sorties en peu de temps. Réessayez plus tard.', valeurs };
    }
    // Fréquence cardiaque : seulement pour un fichier importé ; creerSortie la garde seulement avec l'accord « sante ».
    const frequences =
      origine === 'fichier'
        ? { fcMoyenne: entierOuNul(formData, 'fcMoyenne'), fcMax: entierOuNul(formData, 'fcMax') }
        : undefined;
    const pointsBruts = texteDe(formData, 'pointsGps');
    if (origine === 'fichier' && pointsBruts.length > 10 * 1024 * 1024) {
      return { message: 'Ce fichier dépasse 10 Mo.', valeurs };
    }
    const points = origine === 'fichier' && pointsBruts !== '' ? lirePointsBruts(pointsBruts) : undefined;
    if (origine === 'fichier' && pointsBruts !== '' && points === null) {
      return { message: 'Les points du fichier n’ont pas pu être lus.', valeurs };
    }
    const empreinteBrute = texteDe(formData, 'empreinteFichier').trim();
    if (origine === 'fichier' && empreinteBrute !== '' && !estEmpreinteFichier(empreinteBrute)) {
      return { message: 'L’empreinte du fichier n’a pas pu être lue.', valeurs };
    }
    const toursBruts = texteDe(formData, 'tours');
    const tours = origine === 'fichier' && toursBruts !== '' ? lireTours(toursBruts) : null;
    if (origine === 'fichier' && toursBruts !== '' && tours === null) {
      return { message: 'Les tours du fichier n’ont pas pu être lus.', valeurs };
    }
    const cadence = origine === 'fichier' ? entierOuNul(formData, 'cadenceMoyenne') : null;
    const passagesBruts = texteDe(formData, 'passages');
    const passages = origine === 'fichier' && passagesBruts !== '' ? lirePassages(passagesBruts) : null;
    if (origine === 'fichier' && passagesBruts !== '' && passages === null) {
      return { message: 'Les temps de passage n’ont pas pu être lus.', valeurs };
    }
    return {
      id: await creerSortie(
        usager.id,
        validation.valeur,
        origine,
        origine === 'fichier' ? { refuserDoublon: true } : undefined,
        frequences,
        points ?? undefined,
        origine === 'fichier'
          ? {
              cadenceMoyenne: cadence,
              empreinteFichier: empreinteBrute === '' ? null : empreinteBrute,
              tours,
              passages,
            }
          : undefined,
      ),
    };
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message, valeurs };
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

/**
 * Enregistre le résumé d'un fichier importé (FIT, GPX ou TCX) : seuls les chiffres, la date et le titre sont gardés,
 * plus la fréquence cardiaque moyenne et maximale si la personne a donné son accord « sante ».
 */
export async function enregistrerImport(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const resultat = await enregistrer(formData, 'fichier');
  if ('id' in resultat) {
    revalidatePath('/mon-espace/sorties');
    redirect(`/mon-espace/sorties/${resultat.id}`);
  }
  return resultat;
}

export async function supprimerTraceSortie(formData: FormData): Promise<void> {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/mon-espace/sorties');
  const sortieId = texteDe(formData, 'sortieId');
  try {
    await supprimerTrace(usager.id, sortieId);
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/mon-espace/sorties');
  revalidatePath(`/mon-espace/sorties/${sortieId}`);
}

export async function supprimerMaSortie(formData: FormData): Promise<void> {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/mon-espace/sorties');
  try {
    await supprimerSortie(usager.id, texteDe(formData, 'sortieId'));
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
  const valeurs = { partage };
  try {
    await definirPartage(usager.id, sortieId, partage, caseCochee(formData, 'consentement'));
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) {
      return { erreurs: { consentement: erreur.message }, message: erreur.message, valeurs };
    }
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
    valeurs,
  };
}
