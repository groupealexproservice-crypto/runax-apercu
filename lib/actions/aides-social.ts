/**
 * Ce que partagent les actions des clubs, des sorties de club, des challenges, des événements entre membres, des
 * partenaires et du Performance Lab. Ce module n'est pas une action serveur. Chaque refus se lit dans la langue de la
 * page, sous le champ qu'il vise s'il en vise un, et le texte écrit revient avec lui.
 */
import { redirect } from 'next/navigation';
import { versAvecSuite } from '@/lib/domain/comptes';
import { getT, type MessageKey } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser } from '@/lib/serveur/limitation';
import { usagerCourant, type UsagerConnecte } from '@/lib/serveur/vue';
import { valeursDe, type EtatForm } from './formulaire';

const UNE_HEURE = 60 * 60 * 1000;

/** Gestes permis par compte et par heure, et le refus au-delà. Clubs, challenges et événements partagent les mêmes comptes. */
const LIMITES = {
  'social-creation': { max: 10, refus: 'social.rateLimitedCreate' },
  'social-adhesion': { max: 60, refus: 'social.rateLimitedJoin' },
  'club-nouvelle': { max: 10, refus: 'clubs.rateLimited' },
  'club-geste': { max: 120, refus: 'clubs.rateLimited' },
  'partenaire-geste': { max: 60, refus: 'partners.rateLimited' },
  'lab-geste': { max: 120, refus: 'lab.rateLimited' },
} as const satisfies Record<string, { max: number; refus: MessageKey }>;

/** Vrai tant que la personne reste sous la limite de ce geste. */
export async function sousLaLimite(geste: keyof typeof LIMITES, usagerId: string): Promise<boolean> {
  return autoriser(`${geste}:${usagerId}`, LIMITES[geste].max, UNE_HEURE);
}

/** Refus au-delà de la limite, dans la langue de la page. */
export async function refusDeLimite(geste: keyof typeof LIMITES): Promise<string> {
  return getT(await langueDeLaRequete())(LIMITES[geste].refus);
}

/** Compte connecté ; sinon la connexion, qui ramène ensuite à `suite`. */
export async function compteOuConnexion(suite: string): Promise<UsagerConnecte> {
  const usager = await usagerCourant();
  if (!usager) redirect(await adresseDansLaLangue(versAvecSuite('/compte/connexion', suite)));
  return usager;
}

export async function ouvrir(chemin: string): Promise<never> {
  redirect(await adresseDansLaLangue(chemin));
}

/** Refus traduit ; une erreur inattendue (ou la redirection de Next) remonte. */
export async function refusTraduit(erreur: unknown): Promise<EtatForm> {
  if (erreur instanceof ErreurMetier) return { message: erreur.dans(await langueDeLaRequete()) };
  throw erreur;
}

/** Champ que vise un refus ; tout autre refus se lit au-dessus du bouton. Un nom réservé vise le premier champ. */
const CHAMP_DU_REFUS: Partial<Record<MessageKey, string>> = {
  'social.nameLength': 'nom',
  'social.titleLength': 'titre',
  'social.placeLength': 'lieu',
  'social.descriptionLength': 'description',
  'social.periodInvalid': 'fin',
  'social.dateInvalid': 'debutLe',
  'social.challengeClubRequired': 'clubId',
  'clubs.accessInvalid': 'acces',
  'clubs.postingInvalid': 'publication',
  'clubs.zoneInvalid': 'fuseau',
  'clubs.runHour': 'heure',
  'clubs.runPast': 'debutLe',
  'clubs.runFar': 'debutLe',
  'clubs.invitationDays': 'jours',
  'clubs.invitationPlaces': 'places',
  'clubs.postLength': 'texte',
  'partners.usesInvalid': 'utilisations',
};

/** Refus d'une saisie : sous son champ s'il en vise un, avec tout ce qui était écrit. */
export async function refusDeSaisie(erreur: unknown, formData: FormData, champs: readonly string[]): Promise<EtatForm> {
  if (!(erreur instanceof ErreurMetier)) throw erreur;
  const langue = await langueDeLaRequete();
  const message = erreur.dans(langue);
  const valeurs = valeursDe(formData, champs);
  const champ = erreur.cle === 'social.nameReserved' ? champs[0] : erreur.cle && CHAMP_DU_REFUS[erreur.cle];
  if (!champ || !formData.has(champ)) return { message, valeurs };
  return { message: getT(langue)('forms.fixFields'), erreurs: { [champ]: message }, valeurs };
}
