'use server';

import { revalidatePath } from 'next/cache';
import type { CodeAvisSocial } from '@/lib/domain/social';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import {
  creerChallenge,
  creerEvenement,
  modifierChallenge,
  modifierEvenement,
  quitterChallenge,
  quitterEvenement,
  rejoindreChallenge,
  rejoindreEvenement,
  supprimerChallengeCree,
  supprimerEvenementCree,
  type PageApresDepart,
} from '@/lib/serveur/social';
import { compteOuConnexion, ouvrir, refusDeLimite, refusDeSaisie, refusTraduit, sousLaLimite } from './aides-social';
import { texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/**
 * Challenges et événements entre membres ; les clubs ont leurs actions (./clubs.ts). Aucun refus silencieux, et le texte
 * écrit revient avec le refus (./aides-social.ts). Après une création, un départ ou une suppression, la personne arrive
 * sur une page qui existe pour elle, dans sa langue. Les signalements gardent leur propre limite (./communaute.ts).
 */
const CHALLENGES = '/communaute/challenges';
const EVENEMENTS = '/communaute/evenements';
type Liste = typeof CHALLENGES | typeof EVENEMENTS;

/** Champs de chaque formulaire, le titre en premier. */
const CHAMPS = {
  [CHALLENGES]: ['titre', 'description', 'debut', 'fin', 'clubId'],
  [EVENEMENTS]: ['titre', 'lieu', 'debutLe', 'description'],
} as const satisfies Record<Liste, readonly string[]>;

/** Retour à la liste, avec un avis : la page d'où vient la personne n'existe plus pour elle. */
const revenir = (liste: Liste, avis: CodeAvisSocial) => ouvrir(`${liste}?avis=${avis}`);

async function creation(liste: Liste, formData: FormData, creer: (usagerId: string) => Promise<string>) {
  const valeurs = valeursDe(formData, CHAMPS[liste]);
  return sousPanne({ sujet: 'creation', valeurs }, async (ecrire) => {
    const usager = await compteOuConnexion(liste);
    if (!(await sousLaLimite('social-creation', usager.id))) {
      return { message: await refusDeLimite('social-creation'), valeurs };
    }
    let id: string;
    try {
      id = await ecrire(() => creer(usager.id));
    } catch (erreur) {
      return refusDeSaisie(erreur, formData, CHAMPS[liste]);
    }
    revalidatePath(liste);
    return ouvrir(`${liste}/${id}`);
  });
}

async function adhesion(
  liste: Liste,
  id: string,
  geste: string,
  rejoindre: (usagerId: string) => Promise<void>,
  quitter: (usagerId: string) => Promise<PageApresDepart>,
): Promise<EtatForm> {
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await compteOuConnexion(liste);
    const t = getT(await langueDeLaRequete());
    if (geste !== 'rejoindre' && geste !== 'quitter') return { message: t('forms.fixFields') };
    if (!(await sousLaLimite('social-adhesion', usager.id))) return { message: await refusDeLimite('social-adhesion') };
    let page: PageApresDepart = 'ouverte';
    try {
      if (geste === 'rejoindre') await ecrire(() => rejoindre(usager.id));
      else page = await ecrire(() => quitter(usager.id));
    } catch (erreur) {
      return refusTraduit(erreur);
    }
    revalidatePath(liste);
    if (page !== 'ouverte') return revenir(liste, page === 'supprimee' ? 'club-supprime' : 'parti');
    revalidatePath(`${liste}/${id}`);
    return { reussi: true, message: t(geste === 'rejoindre' ? 'social.joined' : 'social.left') };
  });
}

export async function actionCreerChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return creation(CHALLENGES, formData, (usagerId) =>
    creerChallenge(usagerId, {
      titre: texteDe(formData, 'titre'),
      description: texteDe(formData, 'description'),
      debut: texteDe(formData, 'debut'),
      fin: texteDe(formData, 'fin'),
      clubId: texteDe(formData, 'clubId'),
    }),
  );
}

export async function actionChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const id = texteDe(formData, 'challengeId');
  return adhesion(
    CHALLENGES,
    id,
    texteDe(formData, 'geste'),
    (usagerId) => rejoindreChallenge(usagerId, id),
    (usagerId) => quitterChallenge(usagerId, id),
  );
}

export async function actionCreerEvenement(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return creation(EVENEMENTS, formData, (usagerId) =>
    creerEvenement(usagerId, {
      titre: texteDe(formData, 'titre'),
      lieu: texteDe(formData, 'lieu'),
      debutLe: texteDe(formData, 'debutLe'),
      description: texteDe(formData, 'description'),
    }),
  );
}

export async function actionEvenement(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const id = texteDe(formData, 'evenementId');
  return adhesion(
    EVENEMENTS,
    id,
    texteDe(formData, 'geste'),
    (usagerId) => rejoindreEvenement(usagerId, id),
    (usagerId) => quitterEvenement(usagerId, id),
  );
}

/** Modification par la personne qui a créé le contenu ; la réponse, ou le refus, s'affiche sous le formulaire. */
async function modification(
  liste: Liste,
  id: string,
  formData: FormData,
  modifier: (usagerId: string) => Promise<void>,
): Promise<EtatForm> {
  return sousPanne({ sujet: 'saisie', valeurs: valeursDe(formData, CHAMPS[liste]) }, async (ecrire) => {
    const usager = await compteOuConnexion(liste);
    try {
      await ecrire(() => modifier(usager.id));
    } catch (erreur) {
      return refusDeSaisie(erreur, formData, CHAMPS[liste]);
    }
    revalidatePath(liste);
    revalidatePath(`${liste}/${id}`);
    return { reussi: true, message: getT(await langueDeLaRequete())('social.saved') };
  });
}

/** Suppression par la personne qui a créé le contenu, puis retour à la liste, qui le confirme. */
async function suppression(liste: Liste, supprimer: (usagerId: string) => Promise<void>): Promise<EtatForm> {
  return sousPanne({ sujet: 'suppression' }, async (ecrire) => {
    const usager = await compteOuConnexion(liste);
    try {
      await ecrire(() => supprimer(usager.id));
    } catch (erreur) {
      return refusTraduit(erreur);
    }
    revalidatePath(liste);
    return revenir(liste, 'supprime');
  });
}

export async function actionModifierChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const id = texteDe(formData, 'challengeId');
  return modification(CHALLENGES, id, formData, (usagerId) =>
    modifierChallenge(usagerId, id, {
      titre: texteDe(formData, 'titre'),
      description: texteDe(formData, 'description'),
      debut: texteDe(formData, 'debut'),
      fin: texteDe(formData, 'fin'),
    }),
  );
}

export async function actionSupprimerChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return suppression(CHALLENGES, (usagerId) => supprimerChallengeCree(usagerId, texteDe(formData, 'challengeId')));
}

export async function actionModifierEvenement(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const id = texteDe(formData, 'evenementId');
  return modification(EVENEMENTS, id, formData, (usagerId) =>
    modifierEvenement(usagerId, id, {
      titre: texteDe(formData, 'titre'),
      lieu: texteDe(formData, 'lieu'),
      debutLe: texteDe(formData, 'debutLe'),
      description: texteDe(formData, 'description'),
    }),
  );
}

export async function actionSupprimerEvenement(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return suppression(EVENEMENTS, (usagerId) => supprimerEvenementCree(usagerId, texteDe(formData, 'evenementId')));
}
