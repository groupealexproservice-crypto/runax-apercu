'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { CodeAvisSocial } from '@/lib/domain/social';
import { getT, type MessageKey } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser } from '@/lib/serveur/limitation';
import {
  creerChallenge,
  creerClub,
  creerEvenement,
  modifierChallenge,
  modifierClub,
  modifierEvenement,
  quitterChallenge,
  quitterClub,
  quitterEvenement,
  rejoindreChallenge,
  rejoindreClub,
  rejoindreEvenement,
  supprimerChallengeCree,
  supprimerClubCree,
  supprimerEvenementCree,
  type PageApresDepart,
} from '@/lib/serveur/social';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, valeursDe, type EtatForm } from './formulaire';

/**
 * Clubs, challenges et événements. Chaque refus est affiché dans la langue de la page (messages/*.json, « social ») :
 * plus aucun refus silencieux, et le texte écrit revient avec lui. Après une création, un départ ou une suppression, la
 * personne arrive sur une page qui existe pour elle, dans sa langue. Limites par compte et par heure : 10 créations
 * (clubs, challenges et événements ensemble), 60 inscriptions ou départs. Les signalements gardent leur propre limite
 * (lib/actions/communaute.ts).
 */
const UNE_HEURE = 60 * 60 * 1000;
const LIMITE_CREATIONS_SOCIALES = 10;
const LIMITE_ADHESIONS = 60;

const CLUBS = '/communaute/clubs';
const CHALLENGES = '/communaute/challenges';
const EVENEMENTS = '/communaute/evenements';
type Liste = typeof CLUBS | typeof CHALLENGES | typeof EVENEMENTS;

/** Champs de chaque formulaire, le nom ou le titre en premier. */
const CHAMPS = {
  [CLUBS]: ['nom', 'description'],
  [CHALLENGES]: ['titre', 'description', 'debut', 'fin', 'clubId'],
  [EVENEMENTS]: ['titre', 'lieu', 'debutLe', 'description'],
} as const satisfies Record<Liste, readonly string[]>;

/** Champ que vise un refus. Un nom réservé vise le premier champ ; tout autre refus se lit au-dessus du bouton. */
const CHAMP_DU_REFUS: Partial<Record<MessageKey, string>> = {
  'social.nameLength': 'nom',
  'social.titleLength': 'titre',
  'social.placeLength': 'lieu',
  'social.descriptionLength': 'description',
  'social.periodInvalid': 'fin',
  'social.dateInvalid': 'debutLe',
  'social.challengeClubRequired': 'clubId',
};

async function compte(liste: Liste) {
  const usager = await usagerCourant();
  if (!usager) redirect(await adresseDansLaLangue(`/compte/connexion?suite=${liste}`));
  return usager;
}

async function ouvrir(liste: Liste, id: string): Promise<never> {
  redirect(await adresseDansLaLangue(`${liste}/${id}`));
}

/** Retour à la liste, avec un avis : la page d'où vient la personne n'existe plus pour elle. */
async function revenir(liste: Liste, avis: CodeAvisSocial): Promise<never> {
  redirect(await adresseDansLaLangue(`${liste}?avis=${avis}`));
}

/** Refus traduit ; une erreur inattendue (ou la redirection de Next) remonte. */
async function refus(erreur: unknown): Promise<EtatForm> {
  if (erreur instanceof ErreurMetier) return { message: erreur.dans(await langueDeLaRequete()) };
  throw erreur;
}

/** Refus d'une création ou d'une modification : sous son champ s'il en vise un, avec tout ce qui était écrit. */
async function refusDeSaisie(erreur: unknown, liste: Liste, formData: FormData): Promise<EtatForm> {
  if (!(erreur instanceof ErreurMetier)) throw erreur;
  const langue = await langueDeLaRequete();
  const message = erreur.dans(langue);
  const valeurs = valeursDe(formData, CHAMPS[liste]);
  const champ = erreur.cle === 'social.nameReserved' ? CHAMPS[liste][0] : erreur.cle && CHAMP_DU_REFUS[erreur.cle];
  if (!champ || !formData.has(champ)) return { message, valeurs };
  return { message: getT(langue)('forms.fixFields'), erreurs: { [champ]: message }, valeurs };
}

async function creation(liste: Liste, formData: FormData, creer: (usagerId: string) => Promise<string>) {
  const usager = await compte(liste);
  if (!(await autoriser(`social-creation:${usager.id}`, LIMITE_CREATIONS_SOCIALES, UNE_HEURE))) {
    const message = getT(await langueDeLaRequete())('social.rateLimitedCreate');
    return { message, valeurs: valeursDe(formData, CHAMPS[liste]) };
  }
  let id: string;
  try {
    id = await creer(usager.id);
  } catch (erreur) {
    return refusDeSaisie(erreur, liste, formData);
  }
  revalidatePath(liste);
  return ouvrir(liste, id);
}

async function adhesion(
  liste: Liste,
  id: string,
  geste: string,
  rejoindre: (usagerId: string) => Promise<void>,
  quitter: (usagerId: string) => Promise<PageApresDepart>,
): Promise<EtatForm> {
  const usager = await compte(liste);
  const t = getT(await langueDeLaRequete());
  if (geste !== 'rejoindre' && geste !== 'quitter') return { message: t('forms.fixFields') };
  if (!(await autoriser(`social-adhesion:${usager.id}`, LIMITE_ADHESIONS, UNE_HEURE))) {
    return { message: t('social.rateLimitedJoin') };
  }
  let page: PageApresDepart = 'ouverte';
  try {
    if (geste === 'rejoindre') await rejoindre(usager.id);
    else page = await quitter(usager.id);
  } catch (erreur) {
    return refus(erreur);
  }
  revalidatePath(liste);
  if (page !== 'ouverte') return revenir(liste, page === 'supprimee' ? 'club-supprime' : 'parti');
  revalidatePath(`${liste}/${id}`);
  return { reussi: true, message: t(geste === 'rejoindre' ? 'social.joined' : 'social.left') };
}

export async function actionCreerClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return creation(CLUBS, formData, (usagerId) =>
    creerClub(usagerId, texteDe(formData, 'nom'), texteDe(formData, 'description')),
  );
}

export async function actionClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const id = texteDe(formData, 'clubId');
  return adhesion(
    CLUBS,
    id,
    texteDe(formData, 'geste'),
    (usagerId) => rejoindreClub(usagerId, id),
    (usagerId) => quitterClub(usagerId, id),
  );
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
  const usager = await compte(liste);
  try {
    await modifier(usager.id);
  } catch (erreur) {
    return refusDeSaisie(erreur, liste, formData);
  }
  revalidatePath(liste);
  revalidatePath(`${liste}/${id}`);
  return { reussi: true, message: getT(await langueDeLaRequete())('social.saved') };
}

/** Suppression par la personne qui a créé le contenu, puis retour à la liste, qui le confirme. */
async function suppression(liste: Liste, supprimer: (usagerId: string) => Promise<void>): Promise<EtatForm> {
  const usager = await compte(liste);
  try {
    await supprimer(usager.id);
  } catch (erreur) {
    return refus(erreur);
  }
  revalidatePath(liste);
  return revenir(liste, 'supprime');
}

export async function actionModifierClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const id = texteDe(formData, 'clubId');
  return modification(CLUBS, id, formData, (usagerId) =>
    modifierClub(usagerId, id, { nom: texteDe(formData, 'nom'), description: texteDe(formData, 'description') }),
  );
}

export async function actionSupprimerClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return suppression(CLUBS, (usagerId) => supprimerClubCree(usagerId, texteDe(formData, 'clubId')));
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
