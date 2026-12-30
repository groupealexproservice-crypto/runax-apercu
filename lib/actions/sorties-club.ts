'use server';

import { revalidatePath } from 'next/cache';
import { estSlug } from '@/lib/domain/campagnes';
import { getT, type MessageKey } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import {
  annulerSortie,
  modifierSortieClub,
  proposerSortie,
  repondreSortie,
  supprimerSortieClub,
  type SaisieSortieClub,
} from '@/lib/serveur/sorties-club';
import { compteOuConnexion, ouvrir, refusDeLimite, refusDeSaisie, refusTraduit, sousLaLimite } from './aides-social';
import { texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/** Sorties d'un club (docs/clubs.md) : proposer, corriger, annuler, supprimer, répondre. Leur page est celle d'un événement. */
const CHAMPS = ['titre', 'lieu', 'debutLe', 'heure', 'description'] as const;

const pageDeSortie = (id: string) => `/communaute/evenements/${encodeURIComponent(id)}`;

const saisieDe = (formData: FormData): SaisieSortieClub => ({
  titre: texteDe(formData, 'titre'),
  lieu: texteDe(formData, 'lieu'),
  debutLe: texteDe(formData, 'debutLe'),
  heure: texteDe(formData, 'heure'),
  description: texteDe(formData, 'description'),
});

export async function actionProposerSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const slug = texteDe(formData, 'slug');
  const club = estSlug(slug) ? `/clubs/${slug}` : '/clubs';
  return sousPanne({ sujet: 'creation', valeurs: valeursDe(formData, CHAMPS) }, async (ecrire) => {
    const usager = await compteOuConnexion(club);
    if (!(await sousLaLimite('social-creation', usager.id))) {
      return { message: await refusDeLimite('social-creation'), valeurs: valeursDe(formData, CHAMPS) };
    }
    let id: string;
    try {
      id = await ecrire(() => proposerSortie(usager.id, texteDe(formData, 'clubId'), saisieDe(formData)));
    } catch (erreur) {
      return refusDeSaisie(erreur, formData, CHAMPS);
    }
    revalidatePath(club);
    return ouvrir(pageDeSortie(id));
  });
}

export async function actionModifierSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const id = texteDe(formData, 'evenementId');
  return sousPanne({ sujet: 'saisie', valeurs: valeursDe(formData, CHAMPS) }, async (ecrire) => {
    const usager = await compteOuConnexion(pageDeSortie(id));
    try {
      await ecrire(() => modifierSortieClub(usager.id, id, saisieDe(formData)));
    } catch (erreur) {
      return refusDeSaisie(erreur, formData, CHAMPS);
    }
    revalidatePath(pageDeSortie(id));
    return { reussi: true, message: getT(await langueDeLaRequete())('clubs.runSaved') };
  });
}

/** Un geste sans saisie, dont la réponse se lit sur la page de la sortie. */
async function geste(
  formData: FormData,
  confirmation: MessageKey,
  agir: (usagerId: string, id: string) => Promise<void>,
): Promise<EtatForm> {
  const id = texteDe(formData, 'evenementId');
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await compteOuConnexion(pageDeSortie(id));
    if (!(await sousLaLimite('club-geste', usager.id))) return { message: await refusDeLimite('club-geste') };
    try {
      await ecrire(() => agir(usager.id, id));
    } catch (erreur) {
      return refusTraduit(erreur);
    }
    revalidatePath(pageDeSortie(id));
    return { reussi: true, message: getT(await langueDeLaRequete())(confirmation) };
  });
}

export async function actionAnnulerSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(formData, 'clubs.runCancelledDone', annulerSortie);
}

export async function actionRepondreSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(formData, 'clubs.answered', (usagerId, id) =>
    repondreSortie(usagerId, id, texteDe(formData, 'reponse')),
  );
}

/** Supprimée, la sortie n'a plus de page : la personne revient à son club, qui le confirme. */
export async function actionSupprimerSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const id = texteDe(formData, 'evenementId');
  return sousPanne({ sujet: 'suppression' }, async (ecrire) => {
    const usager = await compteOuConnexion(pageDeSortie(id));
    let slug: string;
    try {
      slug = await ecrire(() => supprimerSortieClub(usager.id, id));
    } catch (erreur) {
      return refusTraduit(erreur);
    }
    revalidatePath(`/clubs/${slug}`);
    return ouvrir(`/clubs/${slug}?avis=supprime`);
  });
}
