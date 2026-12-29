/**
 * Ce que partagent les gestes d'une personne et ceux de l'équipe sur une organisation (docs/organisations.md). Ce module
 * n'est pas une action serveur.
 */
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { autoriser } from '@/lib/serveur/limitation';
import { ErreurOrganisation, type RefusOrganisation } from '@/lib/serveur/organisations';
import { refusTraduit } from './aides-social';
import { valeursDe, type EtatForm } from './formulaire';

const UNE_HEURE = 60 * 60 * 1000;

/**
 * Envois permis par compte et par heure. Accepter, refuser et partir ont leur propre compte : des invitations trop
 * nombreuses n'empêchent jamais de partir.
 */
const LIMITES = {
  'organisation-reponse': 60,
  'organisation-invitation': 60,
  'organisation-geste': 120,
  'organisation-equipe': 60,
} as const;
export type LimiteOrganisation = keyof typeof LIMITES;

/** Compte cet envoi, ou le refuse. À appeler avant tout geste : tests/unit/actions-organisations.test.ts le vérifie. */
export async function exigerLimite(geste: LimiteOrganisation, usagerId: string): Promise<void> {
  if (!(await autoriser(`${geste}:${usagerId}`, LIMITES[geste], UNE_HEURE))) throw new ErreurOrganisation('limite');
}

/** Champ que vise un refus ; tout autre refus se lit au-dessus du bouton. */
const CHAMP_DU_REFUS: Partial<Record<RefusOrganisation, string>> = {
  personne: 'pseudo',
  deja: 'pseudo',
  nom: 'nom',
  reserve: 'nom',
};

/** Refus dans la langue de la page, sous son champ s'il en vise un, avec ce qui était écrit. */
export async function refusDuGeste(erreur: unknown, formData: FormData, champs: readonly string[]): Promise<EtatForm> {
  const refus = await refusTraduit(erreur);
  if (champs.length === 0) return refus;
  const valeurs = valeursDe(formData, champs);
  const champ = erreur instanceof ErreurOrganisation ? CHAMP_DU_REFUS[erreur.raison] : undefined;
  if (!champ || !champs.includes(champ) || !refus.message) return { ...refus, valeurs };
  return {
    message: getT(await langueDeLaRequete())('forms.fixFields'),
    erreurs: { [champ]: refus.message },
    valeurs,
  };
}
