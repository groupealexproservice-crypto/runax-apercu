'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { departGardable, validerSortie, type OrigineSortie, type SaisieSortie } from '@/lib/domain/sorties';
import { origineDuSuivi } from '@/lib/domain/suivi-direct';
import { dateDuJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { codeDe, ErreurMetier } from '@/lib/serveur/erreurs';
import { ErreurFichierDonneesIllisible } from '@/lib/serveur/stockage';
import { lireDessin } from '@/lib/domain/trace-stockee';
import { lireTours } from '@/lib/domain/tours';
import { lirePassages } from '@/lib/domain/passages';
import { estEmpreinteFichier } from '@/lib/domain/doublons';
import {
  creerSortie,
  definirPartage,
  definirSortieDistincte,
  modifierSortie,
  supprimerSortie,
  supprimerTrace,
  type Partage,
} from '@/lib/serveur/journal';
import { autoriser } from '@/lib/serveur/limitation';
import { usagerCourant } from '@/lib/serveur/vue';
import { caseCochee, erreursPar, texteDe, valeursDe, type EtatForm } from './formulaire';

const UNE_HEURE = 60 * 60 * 1000;
const SORTIES_PAR_HEURE = 100;
/** Codes de panne de transport ou d'indisponibilité du serveur PostgreSQL. Pas les erreurs métier, d'authentification,
 * de requête SQL, de migration, de quarantaine ni de journal des révocations. */
const CODES_STOCKAGE_INDISPONIBLE = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EPIPE',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  '57P01',
  '57P02',
  '57P03',
  '08001',
  '08003',
  '08006',
  '53300',
]);

function stockageIndisponible(erreur: unknown): boolean {
  return (
    erreur instanceof ErreurFichierDonneesIllisible ||
    (erreur instanceof Error && CODES_STOCKAGE_INDISPONIBLE.has(codeDe(erreur) ?? ''))
  );
}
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
  'sport',
  'terrain',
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
    sport: texteDe(formData, 'sport'),
    terrain: texteDe(formData, 'terrain'),
  };
}

/** Nombre entier lu dans un champ caché, ou null. Les bornes sont vérifiées côté serveur (frequencesGardables). */
function entierOuNul(formData: FormData, nom: string): number | null {
  const brut = texteDe(formData, nom).trim();
  if (!/^\d{1,3}$/.test(brut)) return null;
  return Number(brut);
}

/** Distance mesurée par la page de suivi, en mètres entiers, ou null si elle n'a rien mesuré. */
function distanceMesuree(formData: FormData): number | null {
  const brut = texteDe(formData, 'distanceMesureeM').trim();
  return /^\d{1,7}$/.test(brut) ? Number(brut) : null;
}

/** Ce qui envoie le formulaire : une page où l'on écrit, un fichier de montre, ou le suivi en direct. */
type Provenance = 'saisie' | 'fichier' | 'suivi';

/**
 * Crée ou modifie une sortie (selon la présence de `sortieId`). Renvoie l'identifiant ou l'état d'erreur. Messages
 * dans la langue de la page qui envoie le formulaire (messages/*.json, « run ») : l'import d'une sortie, la nouvelle
 * sortie et sa modification, dans Mon espace, sont traduits.
 */
async function enregistrer(formData: FormData, provenance: Provenance): Promise<EtatForm | { id: string }> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const valeurs = valeursDe(formData, CHAMPS_SORTIE);
  let ecritureTentee = false;
  try {
    // La résolution de la session lit déjà le stockage. Une panne à cet endroit ne doit pas jeter la saisie ;
    // en revanche aucun enregistrement ne peut commencer avant la confirmation d'une session autorisée.
    const usager = await usagerCourant();
    if (!usager) return { message: t('run.save.signIn') };
    const maintenant = new Date();
    const validation = validerSortie(saisieDe(formData), dateDuJour(maintenant), langue);
    if (!validation.ok) return { erreurs: erreursPar(validation.erreurs), message: t('forms.fixFields'), valeurs };

    const sortieId = texteDe(formData, 'sortieId');
    if (sortieId !== '') {
      ecritureTentee = true;
      await modifierSortie(usager.id, sortieId, validation.valeur);
      return { id: sortieId };
    }
    if (!(await autoriser(`sortie:${usager.id}`, SORTIES_PAR_HEURE, UNE_HEURE))) {
      return { message: t('run.save.rateLimited'), valeurs };
    }
    // Heure de départ : donnée par la montre ou par la page de suivi, jamais par une sortie écrite à la main.
    const depart =
      provenance === 'saisie'
        ? undefined
        : departGardable(texteDe(formData, 'debutLe'), texteDe(formData, 'fuseau'), validation.valeur.date);
    const origine: OrigineSortie =
      provenance === 'suivi'
        ? origineDuSuivi({
            debutLe: depart?.debutLe ?? null,
            dureeS: validation.valeur.dureeS,
            distanceM: validation.valeur.distanceM,
            distanceMesureeM: distanceMesuree(formData),
            maintenant,
          })
        : provenance;
    // Fréquence cardiaque : seulement pour un fichier importé ; creerSortie la garde seulement avec l'accord « sante ».
    const frequences =
      origine === 'fichier'
        ? { fcMoyenne: entierOuNul(formData, 'fcMoyenne'), fcMax: entierOuNul(formData, 'fcMax') }
        : undefined;
    // Dessin du tracé, fait dans le navigateur (import ou suivi en direct) : aucune position n'est reçue ici.
    const dessinBrut = texteDe(formData, 'dessin');
    const dessin = dessinBrut === '' ? undefined : lireDessin(dessinBrut);
    if (dessin === null) return { message: t('run.import.drawing'), valeurs };
    const empreinteBrute = texteDe(formData, 'empreinteFichier').trim();
    if (origine === 'fichier' && empreinteBrute !== '' && !estEmpreinteFichier(empreinteBrute)) {
      return { message: t('run.import.fingerprint'), valeurs };
    }
    const toursBruts = texteDe(formData, 'tours');
    const tours = origine === 'fichier' && toursBruts !== '' ? lireTours(toursBruts) : null;
    if (origine === 'fichier' && toursBruts !== '' && tours === null) {
      return { message: t('run.import.laps'), valeurs };
    }
    const cadence = origine === 'fichier' ? entierOuNul(formData, 'cadenceMoyenne') : null;
    const passagesBruts = texteDe(formData, 'passages');
    const passages = origine === 'fichier' && passagesBruts !== '' ? lirePassages(passagesBruts) : null;
    if (origine === 'fichier' && passagesBruts !== '' && passages === null) {
      return { message: t('run.import.splits'), valeurs };
    }
    ecritureTentee = true;
    return {
      id: await creerSortie(
        usager.id,
        validation.valeur,
        origine,
        depart === undefined ? undefined : { refuserDoublon: origine === 'fichier', depart },
        frequences,
        dessin,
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
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
    if (stockageIndisponible(erreur)) {
      // Si une connexion tombe pendant l'écriture, son résultat est inconnu : ne pas promettre l'absence d'une sortie
      // et ne jamais rejouer automatiquement une création, ce qui pourrait la doubler.
      return {
        message: t(ecritureTentee ? 'run.save.storageOutcomeUnknown' : 'run.save.storageUnavailable'),
        valeurs,
      };
    }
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
 * Enregistre le résumé d'un fichier importé (FIT, GPX ou TCX) : les chiffres, la date et le titre, les tours et les
 * temps de passage, le dessin du tracé sans coordonnées si la personne a choisi d'utiliser les positions, et la
 * fréquence cardiaque si elle a donné son accord « sante ». La page de la sortie,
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

/**
 * Enregistre une sortie mesurée par la page de suivi. Elle est dite « enregistrée en direct » si la page a mesuré sa
 * distance et si son heure est possible (origineDuSuivi) ; sinon elle compte comme écrite à la main.
 */
export async function enregistrerSuivi(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const resultat = await enregistrer(formData, 'suivi');
  if ('id' in resultat) {
    revalidatePath('/mon-espace/sorties');
    redirect(await adresseDansLaLangue(`/mon-espace/sorties/${resultat.id}`));
  }
  return resultat;
}

/** « Ce sont deux sorties différentes », ou le retour sur cette réponse. Les challenges collectifs en tiennent compte. */
export async function direSortieDistincte(formData: FormData): Promise<void> {
  const sortieId = texteDe(formData, 'sortieId');
  const page = `/mon-espace/sorties/${encodeURIComponent(sortieId)}`;
  const usager = await usagerCourant();
  if (!usager) redirect(await adresseDansLaLangue(`/compte/connexion?suite=${page}`));
  try {
    await definirSortieDistincte(usager.id, sortieId, texteDe(formData, 'distincte') === 'oui');
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath(page);
  revalidatePath('/challenges');
}

/** Efface le tracé gardé avec une sortie ; la sortie et ses chiffres restent au journal. */
export async function supprimerTraceSortie(formData: FormData): Promise<void> {
  const usager = await usagerCourant();
  if (!usager) redirect(await adresseDansLaLangue('/compte/connexion?suite=/mon-espace/sorties'));
  const sortieId = texteDe(formData, 'sortieId');
  try {
    await supprimerTrace(usager.id, sortieId);
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/mon-espace/sorties');
  revalidatePath(`/mon-espace/sorties/${sortieId}`);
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
