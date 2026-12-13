/**
 * Gabarits des courriels des comptes (A1, 2e partie), en français et en anglais. Texte brut seulement : lisible par
 * tous les logiciels de courriel et par les lecteurs d'écran.
 *
 * Règles : un lien à usage unique n'apparaît que dans le courriel qui le porte ; aucun courriel ne contient de mot de
 * passe ; chaque courriel dit ce qu'il faut faire si la personne n'est pas à l'origine de la demande. L'avis de
 * modération (C2) ne dit ni quel contenu, ni pourquoi : il renvoie à Mon espace, où la personne connectée lit tout.
 */
import type { LangueCourriel, ModeleCourriel } from '../modele';

/** Durées de validité des liens, en minutes : affichées dans les courriels et appliquées aux jetons. */
export const VALIDITE_LIEN_MINUTES = { reinitialisation: 60, verification: 48 * 60 } as const;

export interface VariablesGabarit {
  pseudo: string;
  /**
   * Lien à usage unique (vérification de l'adresse, réinitialisation du mot de passe), ou page de Mon espace pour
   * l'avis de modération.
   */
  lien?: string;
  /** Page « mot de passe oublié », proposée dans la notification de changement. */
  lienOubli?: string;
  /** Instant du changement de mot de passe. */
  instant?: Date;
}

export interface ContenuCourriel {
  sujet: string;
  texte: string;
}

/** « 60 minutes », « 48 heures » / « 48 hours ». */
function duree(minutes: number, langue: LangueCourriel): string {
  if (minutes <= 60 || minutes % 60 !== 0) return `${minutes} minutes`;
  const heures = minutes / 60;
  return langue === 'fr' ? `${heures} heures` : `${heures} hours`;
}

function dateUtc(instant: Date, langue: LangueCourriel): string {
  return new Intl.DateTimeFormat(langue === 'fr' ? 'fr-CA' : 'en-CA', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(instant);
}

function exiger(valeur: string | undefined, nom: string): string {
  if (valeur === undefined || valeur === '') throw new Error(`Gabarit de courriel : variable ${nom} manquante.`);
  return valeur;
}

const SIGNATURE: Record<LangueCourriel, string> = {
  fr: 'RUNAX\nMessage automatique : merci de ne pas y répondre.',
  en: 'RUNAX\nAutomated message: please do not reply.',
};

/** Compose le sujet et le texte d'un courriel. Lève une erreur si une variable nécessaire manque. */
export function composerCourriel(
  modele: ModeleCourriel,
  langue: LangueCourriel,
  variables: VariablesGabarit,
): ContenuCourriel {
  const { pseudo } = variables;
  switch (modele) {
    case 'verification': {
      const lien = exiger(variables.lien, 'lien');
      const validite = duree(VALIDITE_LIEN_MINUTES.verification, langue);
      return langue === 'fr'
        ? {
            sujet: 'Confirmez votre adresse courriel RUNAX',
            texte: [
              `Bonjour ${pseudo},`,
              'Pour confirmer l’adresse courriel de votre compte RUNAX, ouvrez ce lien, puis appuyez sur « Confirmer mon adresse » :',
              lien,
              `Le lien est valable ${validite} et ne sert qu’une fois.`,
              'Vous n’avez pas créé de compte RUNAX ? Ignorez ce message : l’adresse ne sera pas confirmée sans votre action.',
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: 'Confirm your RUNAX email address',
            texte: [
              `Hello ${pseudo},`,
              'To confirm the email address of your RUNAX account, open this link, then select “Confirm my address”:',
              lien,
              `The link is valid for ${validite} and can be used only once.`,
              'Didn’t create a RUNAX account? Ignore this message: the address will not be confirmed without your action.',
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
    case 'reinitialisation': {
      const lien = exiger(variables.lien, 'lien');
      const validite = duree(VALIDITE_LIEN_MINUTES.reinitialisation, langue);
      return langue === 'fr'
        ? {
            sujet: 'Réinitialiser votre mot de passe RUNAX',
            texte: [
              `Bonjour ${pseudo},`,
              'Une réinitialisation du mot de passe a été demandée pour votre compte RUNAX. Pour choisir un nouveau mot de passe, ouvrez ce lien :',
              lien,
              `Le lien est valable ${validite} et ne sert qu’une fois. Une fois le mot de passe changé, toutes les sessions ouvertes sont fermées.`,
              'Vous n’avez rien demandé ? Ignorez ce message : votre mot de passe ne change pas.',
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: 'Reset your RUNAX password',
            texte: [
              `Hello ${pseudo},`,
              'A password reset was requested for your RUNAX account. To choose a new password, open this link:',
              lien,
              `The link is valid for ${validite} and can be used only once. Once the password is changed, all open sessions are signed out.`,
              'Didn’t ask for this? Ignore this message: your password stays the same.',
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
    case 'mot-de-passe-modifie': {
      const lienOubli = exiger(variables.lienOubli, 'lienOubli');
      if (!variables.instant) throw new Error('Gabarit de courriel : variable instant manquante.');
      const quand = dateUtc(variables.instant, langue);
      return langue === 'fr'
        ? {
            sujet: 'Votre mot de passe RUNAX a été modifié',
            texte: [
              `Bonjour ${pseudo},`,
              `Le mot de passe de votre compte RUNAX a été modifié le ${quand} (heure UTC). Toutes les sessions ouvertes ont été fermées.`,
              'Si c’est bien vous, vous n’avez rien à faire.',
              `Si ce n’est pas vous, choisissez tout de suite un nouveau mot de passe depuis cette page :\n${lienOubli}`,
              'Pour votre sécurité, ce message ne contient jamais votre mot de passe.',
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: 'Your RUNAX password was changed',
            texte: [
              `Hello ${pseudo},`,
              `The password of your RUNAX account was changed on ${quand} (UTC). All open sessions were signed out.`,
              'If this was you, there is nothing else to do.',
              `If it wasn’t you, choose a new password right away from this page:\n${lienOubli}`,
              'For your security, this message never contains your password.',
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
    case 'moderation': {
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: 'Une décision de modération concerne votre compte RUNAX',
            texte: [
              `Bonjour ${pseudo},`,
              'L’équipe RUNAX a pris une décision de modération sur l’un de vos contenus, ou a répondu à votre contestation.',
              `Pour lire la décision, ses motifs et la façon de la contester, connectez-vous puis ouvrez cette page :\n${lien}`,
              'Pour protéger votre vie privée, ce message ne dit pas de quel contenu il s’agit.',
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: 'A moderation decision concerns your RUNAX account',
            texte: [
              `Hello ${pseudo},`,
              'The RUNAX team made a moderation decision about one of your posts, or answered your appeal.',
              `To read the decision, its reasons and how to appeal it, sign in and open this page:\n${lien}`,
              'To protect your privacy, this message does not say which post it is about.',
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
  }
}
