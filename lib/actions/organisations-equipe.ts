'use server';

import { revalidatePath } from 'next/cache';
import type { Vue } from '@/lib/domain/communaute';
import { creerOrganisation, designerAdministration, fermerOrganisation } from '@/lib/serveur/organisations';
import { equipe, GESTE_INCONNU, MESSAGE_EQUIPE } from './aides-equipe';
import { exigerLimite, refusDuGeste } from './aides-organisations';
import { texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/**
 * Gestes de l'équipe sur les organisations (docs/organisations.md) : créer, désigner qui administre, fermer, rouvrir. Elle
 * n'entre jamais dans une organisation. Réponses en français. Le serveur vérifie de nouveau que la personne est de l'équipe.
 */
async function geste(
  formData: FormData,
  message: string,
  agir: (vue: Vue) => Promise<unknown>,
  champs: readonly string[] = [],
): Promise<EtatForm> {
  return sousPanne({ sujet: 'equipe', valeurs: valeursDe(formData, champs) }, async (ecrire) => {
    const vue = await equipe();
    if (!vue?.usagerId) return { message: MESSAGE_EQUIPE };
    try {
      await exigerLimite('organisation-equipe', vue.usagerId);
      await ecrire(() => agir(vue));
    } catch (erreur) {
      return refusDuGeste(erreur, formData, champs);
    }
    revalidatePath('/administration/organisations');
    return { reussi: true, message };
  });
}

/** Crée une organisation et invite la personne qui l'administrera. */
export async function actionCreerOrganisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const saisie = { nom: texteDe(formData, 'nom'), administration: texteDe(formData, 'pseudo') };
  return geste(
    formData,
    'Organisation créée. Dites à cette personne d’ouvrir sa page Organisations pour accepter.',
    (vue) => creerOrganisation(vue, saisie),
    ['nom', 'pseudo'],
  );
}

/** Invite quelqu'un à administrer une organisation qui n'a plus personne pour le faire. */
export async function actionDesignerAdministration(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(
    formData,
    'Invitation enregistrée. Dites à cette personne d’ouvrir sa page Organisations pour accepter.',
    (vue) => designerAdministration(vue, texteDe(formData, 'organisationId'), texteDe(formData, 'pseudo')),
    ['pseudo'],
  );
}

/** Ferme une organisation, ou la rouvre. */
export async function actionFermerOrganisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const choix = texteDe(formData, 'geste');
  if (choix !== 'fermer' && choix !== 'rouvrir') return { message: GESTE_INCONNU };
  const fermer = choix === 'fermer';
  return geste(formData, fermer ? 'Organisation fermée.' : 'Organisation rouverte.', (vue) =>
    fermerOrganisation(vue, texteDe(formData, 'organisationId'), fermer),
  );
}
