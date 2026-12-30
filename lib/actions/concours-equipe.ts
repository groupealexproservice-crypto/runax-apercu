'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  RAISONS_ECART,
  SEMAINES_MAX,
  validerReglesConcours,
  VALIDATIONS_CONCOURS,
  type RaisonEcart,
  type SaisieConcours,
  type StatutGagnant,
  type ValidationConcours,
} from '@/lib/domain/concours';
import { accorder } from '@/lib/i18n/remplir';
import {
  codesDesTerritoires,
  noterValidation,
  ouvrirConcours,
  reglerConcours,
  retirerValidation,
  simulerTirage,
  suivreGagnant,
  tirerAuSort,
  verifierTirage,
} from '@/lib/serveur/concours';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { equipe, GESTE_INCONNU, MESSAGE_EQUIPE, refus } from './aides-equipe';
import { caseCochee, erreursPar, MESSAGE_CORRIGER, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/** Gestes de l'équipe sur le concours d'un challenge (/administration/challenges/[id]/concours). En français. */
const page = (campagneId: string) => `/administration/challenges/${encodeURIComponent(campagneId)}/concours`;

function rafraichir(campagneId: string): void {
  revalidatePath(page(campagneId));
  revalidatePath('/challenges', 'layout');
}

export async function enregistrerReglesConcours(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const codes = codesDesTerritoires();
  const valeurs = valeursDe(formData, [
    'exclusion',
    'semainesFinal',
    'delaiReponseJours',
    ...codes.map((code) => `territoire-${code}`),
  ]);
  return sousPanne({ sujet: 'equipe', valeurs }, async (ecrire) => {
    const vue = await equipe();
    if (!vue) return { message: MESSAGE_EQUIPE };
    const campagneId = texteDe(formData, 'campagneId');
    const saisie: SaisieConcours = {
      exclusion: texteDe(formData, 'exclusion'),
      semainesFinal: texteDe(formData, 'semainesFinal'),
      delaiReponseJours: texteDe(formData, 'delaiReponseJours'),
      territoires: codes.filter((code) => caseCochee(formData, `territoire-${code}`)),
    };
    // Le serveur vérifie encore que le challenge a autant de semaines.
    const validation = validerReglesConcours(saisie, SEMAINES_MAX, codes);
    if (!validation.ok) return { message: MESSAGE_CORRIGER, erreurs: erreursPar(validation.erreurs), valeurs };
    try {
      await ecrire(() => reglerConcours(vue, campagneId, saisie));
    } catch (erreur) {
      return refus(erreur, valeurs);
    }
    rafraichir(campagneId);
    return { reussi: true, message: 'Règles enregistrées.', valeurs };
  });
}

function validationDe(formData: FormData): ValidationConcours | undefined {
  const type = texteDe(formData, 'type');
  return VALIDATIONS_CONCOURS.find((validation) => validation === type);
}

/** Note qu'un document existe, avec sa référence. Le document reste chez l'équipe. */
export async function enregistrerValidation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const valeurs = valeursDe(formData, ['reference']);
  return sousPanne({ sujet: 'equipe', valeurs }, async (ecrire) => {
    const vue = await equipe();
    if (!vue) return { message: MESSAGE_EQUIPE };
    const type = validationDe(formData);
    if (!type) return { message: 'Choisissez une validation de la liste.' };
    const campagneId = texteDe(formData, 'campagneId');
    try {
      await ecrire(() => noterValidation(vue, campagneId, type, texteDe(formData, 'reference')));
    } catch (erreur) {
      if (!(erreur instanceof ErreurMetier)) throw erreur;
      return { message: MESSAGE_CORRIGER, erreurs: { reference: erreur.message }, valeurs };
    }
    rafraichir(campagneId);
    return { reussi: true, message: 'Validation notée.', valeurs };
  });
}

/** Un essai, un tirage, son contrôle, l'ouverture du concours, ou une validation retirée. */
export async function gererConcours(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'tirage' }, async (ecrire) => {
    const vue = await equipe();
    if (!vue) return { message: MESSAGE_EQUIPE };
    const campagneId = texteDe(formData, 'campagneId');
    const geste = texteDe(formData, 'geste');
    let message = '';
    try {
      switch (geste) {
        case 'simuler':
        case 'tirer': {
          const semaine = texteDe(formData, 'semaine');
          if (!/^\d{1,2}$/.test(semaine)) return { message: 'Ce tirage est introuvable : rouvrez la page.' };
          if (geste === 'simuler') {
            await ecrire(() => simulerTirage(vue, campagneId, Number(semaine)));
            message = 'Essai fait. Aucun lot n’est donné et personne n’est prévenu.';
          } else {
            await ecrire(() => tirerAuSort(vue, campagneId, Number(semaine)));
            message = 'Tirage fait. Vérifiez chaque personne avant de lui écrire.';
          }
          break;
        }
        case 'verifier': {
          const { etat, candidats } = await verifierTirage(vue, texteDe(formData, 'tirageId'));
          if (etat === 'identique') {
            return { reussi: true, message: 'Même liste et mêmes personnes : le tirage se refait à l’identique.' };
          }
          const personnes = accorder({ un: '{n} personne', plusieurs: '{n} personnes' }, candidats, 'fr');
          return etat === 'liste-changee'
            ? {
                message: `La liste a changé depuis (${personnes} aujourd’hui) : un départ, un compte supprimé ou une règle. L’empreinte gardée prouve celle du tirage.`,
              }
            : {
                message:
                  'La liste est la même, mais une personne a changé de place ou a été passée : ce tirage est à examiner.',
              };
        }
        case 'ouvrir':
          await ecrire(() => ouvrirConcours(vue, campagneId));
          break;
        case 'retirer-validation': {
          const type = validationDe(formData);
          if (!type) return { message: 'Choisissez une validation de la liste.' };
          await ecrire(() => retirerValidation(vue, campagneId, type));
          message = 'Validation retirée.';
          break;
        }
        default:
          return { message: GESTE_INCONNU };
      }
    } catch (erreur) {
      return refus(erreur);
    }
    rafraichir(campagneId);
    if (geste === 'ouvrir') redirect(`${page(campagneId)}?avis=ouvert`);
    return { reussi: true, message };
  });
}

/** « verifie », « accepte », « remis », ou « ecarte: » suivi de sa raison. */
function etapeDe(brut: string): { statut: StatutGagnant; raison: RaisonEcart | null } | null {
  if (brut === 'verifie' || brut === 'accepte' || brut === 'remis') return { statut: brut, raison: null };
  const raison = RAISONS_ECART.find((valeur) => brut === `ecarte:${valeur}`);
  return raison ? { statut: 'ecarte', raison } : null;
}

/** Avance d'une étape la suite donnée à une personne tirée au sort. */
export async function suivrePersonne(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'equipe', valeurs: valeursDe(formData, ['suite']) }, async (ecrire) => {
    const vue = await equipe();
    if (!vue) return { message: MESSAGE_EQUIPE };
    const etape = etapeDe(texteDe(formData, 'suite'));
    if (!etape) return { message: 'Choisissez une étape de la liste.' };
    let message = 'Étape enregistrée.';
    try {
      const { remplacant } = await ecrire(() =>
        suivreGagnant(vue, texteDe(formData, 'tirageId'), Number(texteDe(formData, 'rang')), etape),
      );
      if (remplacant !== null) message += ` Le lot passe à la personne de rang ${remplacant}.`;
      else if (etape.statut === 'ecarte') message += ' La liste est épuisée : ce lot reste sans gagnant.';
    } catch (erreur) {
      return refus(erreur);
    }
    rafraichir(texteDe(formData, 'campagneId'));
    return { reussi: true, message };
  });
}
