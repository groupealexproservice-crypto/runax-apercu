'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { validerCampagne, validerReglement, type SaisieCampagne } from '@/lib/domain/campagnes';
import { formaterKm } from '@/lib/domain/formats';
import { SPORTS_SORTIE, TERRAINS_SORTIE } from '@/lib/domain/sorties';
import { MARQUE } from '@/lib/ecosysteme/marque';
import {
  archiverCampagne,
  cloreSemaine,
  creerCampagne,
  creerPilote,
  definirRegles,
  modifierCampagne,
  publierCampagne,
  reconcilierCampagne,
  supprimerBrouillon,
} from '@/lib/serveur/campagnes';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';
import { caseCochee, erreursPar, MESSAGE_CORRIGER, texteDe, valeursDe, type EtatForm } from './formulaire';

/** Gestes de l'équipe sur les challenges collectifs (/administration/challenges). Pages et réponses en français. */
const MESSAGE_EQUIPE = `Action réservée à l’équipe ${MARQUE}.`;
const LISTE = '/administration/challenges';

const CHAMPS = [
  'slug',
  'titreFr',
  'titreEn',
  'accrocheFr',
  'accrocheEn',
  'descriptionFr',
  'descriptionEn',
  'debut',
  'fin',
  'fuseau',
  'objectifKm',
] as const satisfies readonly (keyof SaisieCampagne)[];

async function equipe() {
  const usager = await usagerCourant();
  return usager?.estAdmin ? vueDe(usager) : null;
}

function rafraichir(campagneId?: string): void {
  revalidatePath(LISTE);
  if (campagneId) revalidatePath(`${LISTE}/${campagneId}`);
  // Le catalogue, la page et le règlement de chaque challenge.
  revalidatePath('/challenges', 'layout');
}

function refus(erreur: unknown, valeurs?: Record<string, string>): EtatForm {
  if (erreur instanceof ErreurMetier) return { message: erreur.message, ...(valeurs ? { valeurs } : {}) };
  throw erreur;
}

/** Crée un brouillon, ou corrige un challenge si son identifiant est donné. */
export async function enregistrerChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const vue = await equipe();
  if (!vue) return { message: MESSAGE_EQUIPE };
  const valeurs = valeursDe(formData, CHAMPS);
  const saisie = Object.fromEntries(
    CHAMPS.map((champ) => [champ, texteDe(formData, champ)]),
  ) as unknown as SaisieCampagne;
  const validation = validerCampagne(saisie);
  if (!validation.ok) return { message: MESSAGE_CORRIGER, erreurs: erreursPar(validation.erreurs), valeurs };
  const campagneId = texteDe(formData, 'campagneId');
  let nouveau: string;
  try {
    if (campagneId !== '') {
      await modifierCampagne(vue, campagneId, saisie);
      rafraichir(campagneId);
      return { reussi: true, message: 'Modifications enregistrées.', valeurs };
    }
    nouveau = await creerCampagne(vue, saisie);
  } catch (erreur) {
    return refus(erreur, valeurs);
  }
  rafraichir();
  redirect(`${LISTE}/${nouveau}?avis=cree`);
}

/** Brouillon prérempli du pilote de Montréal, à relire avant de le publier. */
export async function creerPiloteMontreal(): Promise<EtatForm> {
  const vue = await equipe();
  if (!vue) return { message: MESSAGE_EQUIPE };
  let id: string;
  try {
    id = await creerPilote(vue);
  } catch (erreur) {
    return refus(erreur);
  }
  rafraichir();
  redirect(`${LISTE}/${id}?avis=pilote`);
}

export async function enregistrerReglement(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const vue = await equipe();
  if (!vue) return { message: MESSAGE_EQUIPE };
  const campagneId = texteDe(formData, 'campagneId');
  const cochees = <T extends string>(prefixe: string, choix: readonly T[]) =>
    choix.filter((valeur) => caseCochee(formData, `${prefixe}-${valeur}`));
  const valeurs = valeursDe(formData, [
    'distanceMinKm',
    'saisieManuelle',
    'depuis',
    'plafondJourKm',
    'delaiCorrectionJours',
    'effetLe',
    'resumeFr',
    'resumeEn',
    ...SPORTS_SORTIE.map((sport) => `sport-${sport}`),
    ...TERRAINS_SORTIE.map((terrain) => `terrain-${terrain}`),
  ]);
  const validation = validerReglement({
    distanceMinKm: texteDe(formData, 'distanceMinKm'),
    sports: cochees('sport', SPORTS_SORTIE),
    terrains: cochees('terrain', TERRAINS_SORTIE),
    saisieManuelle: caseCochee(formData, 'saisieManuelle'),
    depuis: texteDe(formData, 'depuis'),
    plafondJourKm: texteDe(formData, 'plafondJourKm'),
    delaiCorrectionJours: texteDe(formData, 'delaiCorrectionJours'),
  });
  if (!validation.ok) return { message: MESSAGE_CORRIGER, erreurs: erreursPar(validation.erreurs), valeurs };
  try {
    await definirRegles(vue, campagneId, validation.valeur, {
      effetLe: texteDe(formData, 'effetLe'),
      resumeFr: texteDe(formData, 'resumeFr'),
      resumeEn: texteDe(formData, 'resumeEn'),
    });
  } catch (erreur) {
    return refus(erreur, valeurs);
  }
  rafraichir(campagneId);
  return { reussi: true, message: 'Règlement enregistré.', valeurs };
}

/**
 * Publier, archiver, clore une semaine, vérifier le total ou supprimer un brouillon. Un geste qui change l'état du
 * challenge rouvre la fiche en haut, avec son avis : le bouton qui l'a lancé n'y est plus.
 */
export async function gererChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const vue = await equipe();
  if (!vue) return { message: MESSAGE_EQUIPE };
  const campagneId = texteDe(formData, 'campagneId');
  let message = '';
  let suite: string | null = null;
  try {
    switch (texteDe(formData, 'geste')) {
      case 'publier':
        await publierCampagne(vue, campagneId);
        suite = `${LISTE}/${campagneId}?avis=publie`;
        break;
      case 'archiver':
        await archiverCampagne(vue, campagneId);
        suite = `${LISTE}/${campagneId}?avis=archive`;
        break;
      case 'clore':
        await cloreSemaine(vue, texteDe(formData, 'periodeId'));
        message = 'Semaine close : ses sommes ne changent plus.';
        break;
      case 'recalculer': {
        const { lignes, avant, apres } = await reconcilierCampagne(vue, campagneId);
        message =
          lignes === 0 && avant === apres
            ? `Total vérifié : ${formaterKm(apres)} km, rien à corriger.`
            : `Total recalculé : ${formaterKm(avant)} km avant, ${formaterKm(apres)} km après.`;
        break;
      }
      case 'supprimer':
        await supprimerBrouillon(vue, campagneId);
        suite = `${LISTE}?avis=supprime`;
        break;
      default:
        return { message: 'Geste inconnu.' };
    }
  } catch (erreur) {
    return refus(erreur);
  }
  rafraichir(campagneId);
  if (suite !== null) redirect(suite);
  return { reussi: true, message };
}
