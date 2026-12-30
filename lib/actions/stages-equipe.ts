'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  champDuJour,
  DUREE_STAGE_MAX_JOURS,
  TEXTES_JOUR,
  TEXTES_STAGE,
  validerProgramme,
  validerStage,
  type SaisieStage,
} from '@/lib/domain/stages';
import {
  archiverStage,
  creerStage,
  enregistrerProgramme,
  fermerStage,
  modifierStage,
  noterContact,
  publierStage,
  relireStage,
  rouvrirStage,
  supprimerBrouillonStage,
} from '@/lib/serveur/stages';
import { equipe, GESTE_INCONNU, MESSAGE_EQUIPE, refus } from './aides-equipe';
import { erreursPar, MESSAGE_CORRIGER, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/** Gestes de l'équipe sur les stages (/administration/stages). Pages et réponses en français. */
const LISTE = '/administration/stages';

const CHAMPS: readonly (keyof SaisieStage)[] = [
  'slug',
  'debut',
  'fin',
  'fuseau',
  'niveau',
  'places',
  'demandesMax',
  'contact',
  ...TEXTES_STAGE,
];

function rafraichir(): void {
  revalidatePath(LISTE, 'layout');
  revalidatePath('/espaces/camps', 'layout');
}

/** Crée un brouillon, ou corrige un stage si son identifiant est donné. */
export async function enregistrerStage(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const valeurs = valeursDe(formData, CHAMPS);
  return sousPanne({ sujet: 'equipe', valeurs }, async (ecrire) => {
    const vue = await equipe();
    if (!vue) return { message: MESSAGE_EQUIPE };
    const saisie = valeurs as SaisieStage;
    const validation = validerStage(saisie);
    if (!validation.ok) return { message: MESSAGE_CORRIGER, erreurs: erreursPar(validation.erreurs), valeurs };
    const stageId = texteDe(formData, 'stageId');
    let nouveau: string;
    try {
      if (stageId !== '') {
        await ecrire(() => modifierStage(vue, stageId, saisie, texteDe(formData, 'vuLe')));
        rafraichir();
        // Sans les valeurs : la page relue montre ce que le serveur a gardé.
        return { reussi: true, message: 'Fiche enregistrée. Le stage est à relire.' };
      }
      nouveau = await ecrire(() => creerStage(vue, saisie));
    } catch (erreur) {
      return refus(erreur, valeurs);
    }
    rafraichir();
    redirect(`${LISTE}/${nouveau}?avis=cree`);
  });
}

export async function enregistrerJours(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const nombre = Math.min(Number(texteDe(formData, 'jours')) || 0, DUREE_STAGE_MAX_JOURS);
  const valeurs = valeursDe(
    formData,
    Array.from({ length: nombre }, (_, i) => TEXTES_JOUR.map((champ) => champDuJour(i + 1, champ))).flat(),
  );
  return sousPanne({ sujet: 'equipe', valeurs }, async (ecrire) => {
    const vue = await equipe();
    if (!vue) return { message: MESSAGE_EQUIPE };
    // Le serveur refuse toute journée au-delà du dernier jour du stage.
    const validation = validerProgramme((champ) => valeurs[champ] ?? '', nombre);
    if (!validation.ok) return { message: MESSAGE_CORRIGER, erreurs: erreursPar(validation.erreurs), valeurs };
    try {
      await ecrire(() =>
        enregistrerProgramme(vue, texteDe(formData, 'stageId'), validation.valeur, texteDe(formData, 'vuLe')),
      );
    } catch (erreur) {
      return refus(erreur, valeurs);
    }
    rafraichir();
    return { reussi: true, message: 'Programme enregistré. Le stage est à relire.' };
  });
}

/** Relire, publier, fermer, rouvrir, archiver ou supprimer. La fiche se rouvre en haut, avec son avis. */
export async function gererStage(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'equipe', valeurs: valeursDe(formData, ['motif']) }, async (ecrire) => {
    const vue = await equipe();
    if (!vue) return { message: MESSAGE_EQUIPE };
    const stageId = texteDe(formData, 'stageId');
    const vuLe = texteDe(formData, 'vuLe');
    let avis: string;
    try {
      switch (texteDe(formData, 'geste')) {
        case 'relire':
          await ecrire(() => relireStage(vue, stageId, vuLe));
          avis = 'relu';
          break;
        case 'publier':
          await ecrire(() => publierStage(vue, stageId, vuLe));
          avis = 'publie';
          break;
        case 'fermer':
          await ecrire(() => fermerStage(vue, stageId, texteDe(formData, 'motif')));
          avis = 'ferme';
          break;
        case 'rouvrir':
          await ecrire(() => rouvrirStage(vue, stageId));
          avis = 'rouvert';
          break;
        case 'archiver':
          await ecrire(() => archiverStage(vue, stageId));
          avis = 'archive';
          break;
        case 'supprimer':
          await ecrire(() => supprimerBrouillonStage(vue, stageId));
          avis = 'supprime';
          break;
        default:
          return { message: GESTE_INCONNU };
      }
    } catch (erreur) {
      return refus(erreur);
    }
    rafraichir();
    redirect(avis === 'supprime' ? `${LISTE}?avis=supprime` : `${LISTE}/${encodeURIComponent(stageId)}?avis=${avis}`);
  });
}

/** Note, sur la demande d'une personne, que l'équipe lui a écrit ; ou retire cette note. */
export async function noterEcrit(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'equipe' }, async (ecrire) => {
    const vue = await equipe();
    if (!vue) return { message: MESSAGE_EQUIPE };
    const ecrit = texteDe(formData, 'geste') === 'ecrit';
    try {
      await ecrire(() => noterContact(vue, texteDe(formData, 'stageId'), texteDe(formData, 'usagerId'), ecrit));
    } catch (erreur) {
      return refus(erreur);
    }
    rafraichir();
    return { reussi: true, message: ecrit ? 'Noté. La personne le voit sur la page du stage.' : 'Note retirée.' };
  });
}
