/**
 * Gabarits des courriels des comptes (A1, 2e partie), en français et en anglais. Texte brut seulement : lisible par
 * tous les logiciels de courriel et par les lecteurs d'écran.
 *
 * Règles : un lien à usage unique n'apparaît que dans le courriel qui le porte ; aucun courriel ne contient de mot de
 * passe ; chaque courriel dit ce qu'il faut faire si la personne n'est pas à l'origine de la demande. L'avis de
 * modération (C2) ne dit ni quel contenu, ni pourquoi : il renvoie à Mon espace, où la personne connectée lit tout.
 * L'avis d'un club, envoyé seulement sur demande, fait de même et dit comment l'arrêter.
 * L'avis envoyé à l'ancienne adresse après un changement ne cite pas la nouvelle : il porte un lien qui rétablit
 * l'ancienne adresse (« Ce n'était pas moi »), puisque le lien « mot de passe oublié » partirait désormais vers la
 * nouvelle. L'avis envoyé à l'adresse remplacée par un rétablissement ne porte aucun lien : il renvoie au contact.
 * L'avis d'incident de confidentialité reprend le texte écrit par l'équipe, rubrique par rubrique, et donne les
 * coordonnées de la personne responsable de la protection des renseignements personnels (sinon le contact) ; il ne
 * porte aucun lien ajouté par le site.
 */
import { RUBRIQUES_AVIS, TITRES_RUBRIQUES, type TexteAvis } from '@/lib/domain/avis-incident';
import { formaterDateHeure } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { LangueCourriel, ModeleCourriel } from '../modele';

/** Durées de validité des liens, en minutes : affichées dans les courriels et appliquées aux jetons. */
export const VALIDITE_LIEN_MINUTES = {
  reinitialisation: 60,
  verification: 48 * 60,
  'changement-adresse': 24 * 60,
  'retablissement-adresse': 7 * 24 * 60,
} as const;

export interface VariablesGabarit {
  pseudo: string;
  /**
   * Lien à usage unique (vérification de l'adresse, réinitialisation du mot de passe, nouvelle adresse, rétablissement
   * de l'ancienne adresse), ou page de Mon espace pour l'avis de modération et l'avis d'un club.
   */
  lien?: string;
  /** Page « mot de passe oublié », proposée dans la notification de changement. */
  lienOubli?: string;
  /** Instant du changement de mot de passe ou d'adresse, ou du rétablissement. */
  instant?: Date;
  /**
   * Adresse de contact du site, ou sa page de contact : avis de changement et de rétablissement d'adresse, et avis
   * d'incident quand la personne responsable n'est pas désignée.
   */
  contact?: string;
  /** Avis d'incident : texte écrit par l'équipe, dans la langue du compte. */
  avis?: TexteAvis;
  /**
   * Avis d'incident : nom et adresse de la personne responsable de la protection des renseignements personnels, quand
   * elle est désignée (PRIVACY_OFFICER_NAME, PRIVACY_OFFICER_EMAIL) ; sinon le texte renvoie à `contact`.
   */
  responsable?: string;
}

export interface ContenuCourriel {
  sujet: string;
  texte: string;
}

const JOUR_MINUTES = 24 * 60;

/** « 60 minutes », « 48 heures » / « 48 hours » ; au-delà de 48 heures, en jours : « 7 jours » / « 7 days ». */
function duree(minutes: number, langue: LangueCourriel): string {
  if (minutes <= 60 || minutes % 60 !== 0) return `${minutes} minutes`;
  if (minutes > 2 * JOUR_MINUTES && minutes % JOUR_MINUTES === 0) {
    const jours = minutes / JOUR_MINUTES;
    return langue === 'fr' ? `${jours} jours` : `${jours} days`;
  }
  const heures = minutes / 60;
  return langue === 'fr' ? `${heures} heures` : `${heures} hours`;
}

/**
 * « 21 décembre 2026 à 20 h 30 (heure de Montréal) », « December 21, 2026 at 8:30 p.m. (Montréal time) » : l'heure du
 * site, avec son fuseau. Une personne doit reconnaître tout de suite un changement qu'elle vient de faire.
 */
function momentDe(instant: Date, langue: LangueCourriel): string {
  const fuseau = langue === 'fr' ? 'heure de Montréal' : 'Montréal time';
  return `${formaterDateHeure(instant.toISOString(), langue)} (${fuseau})`;
}

function exiger(valeur: string | undefined, nom: string): string {
  if (valeur === undefined || valeur === '') throw new Error(`Gabarit de courriel : variable ${nom} manquante.`);
  return valeur;
}

const SIGNATURE: Record<LangueCourriel, string> = {
  fr: `${MARQUE}\nMessage automatique : merci de ne pas y répondre.`,
  en: `${MARQUE}\nAutomated message: please do not reply.`,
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
            sujet: `Confirmez votre adresse courriel ${MARQUE}`,
            texte: [
              `Bonjour ${pseudo},`,
              `Pour confirmer l’adresse courriel de votre compte ${MARQUE}, ouvrez ce lien, puis appuyez sur « Confirmer mon adresse » :`,
              lien,
              `Le lien est valable ${validite} et ne sert qu’une fois.`,
              `Vous n’avez pas créé de compte ${MARQUE} ? Ignorez ce message : l’adresse ne sera pas confirmée sans votre action.`,
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: `Confirm your ${MARQUE} email address`,
            texte: [
              `Hello ${pseudo},`,
              `To confirm the email address of your ${MARQUE} account, open this link, then select “Confirm my address”:`,
              lien,
              `The link is valid for ${validite} and can be used only once.`,
              `Didn’t create a ${MARQUE} account? Ignore this message: the address will not be confirmed without your action.`,
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
    case 'reinitialisation': {
      const lien = exiger(variables.lien, 'lien');
      const validite = duree(VALIDITE_LIEN_MINUTES.reinitialisation, langue);
      return langue === 'fr'
        ? {
            sujet: `Réinitialiser votre mot de passe ${MARQUE}`,
            texte: [
              `Bonjour ${pseudo},`,
              `Une réinitialisation du mot de passe a été demandée pour votre compte ${MARQUE}. Pour choisir un nouveau mot de passe, ouvrez ce lien :`,
              lien,
              `Le lien est valable ${validite} et ne sert qu’une fois. Une fois le mot de passe changé, toutes les sessions ouvertes sont fermées.`,
              'Vous n’avez rien demandé ? Ignorez ce message : votre mot de passe ne change pas.',
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: `Reset your ${MARQUE} password`,
            texte: [
              `Hello ${pseudo},`,
              `A password reset was requested for your ${MARQUE} account. To choose a new password, open this link:`,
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
      const quand = momentDe(variables.instant, langue);
      return langue === 'fr'
        ? {
            sujet: `Votre mot de passe ${MARQUE} a été modifié`,
            texte: [
              `Bonjour ${pseudo},`,
              `Le mot de passe de votre compte ${MARQUE} a été modifié le ${quand}. Toutes les sessions ouvertes ont été fermées.`,
              'Si c’est bien vous, vous n’avez rien à faire.',
              `Si ce n’est pas vous, choisissez tout de suite un nouveau mot de passe depuis cette page :\n${lienOubli}`,
              'Pour votre sécurité, ce message ne contient jamais votre mot de passe.',
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: `Your ${MARQUE} password was changed`,
            texte: [
              `Hello ${pseudo},`,
              `The password of your ${MARQUE} account was changed on ${quand}. All open sessions were signed out.`,
              'If this was you, there is nothing else to do.',
              `If it wasn’t you, choose a new password right away from this page:\n${lienOubli}`,
              'For your security, this message never contains your password.',
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
    case 'changement-adresse': {
      const lien = exiger(variables.lien, 'lien');
      const validite = duree(VALIDITE_LIEN_MINUTES['changement-adresse'], langue);
      return langue === 'fr'
        ? {
            sujet: `Confirmez la nouvelle adresse de votre compte ${MARQUE}`,
            texte: [
              `Bonjour ${pseudo},`,
              `Vous avez demandé que votre compte ${MARQUE} utilise désormais cette adresse courriel. Pour confirmer, ouvrez ce lien, puis appuyez sur « Confirmer ma nouvelle adresse » :`,
              lien,
              `Le lien est valable ${validite} et ne sert qu’une fois. Tant que vous ne confirmez pas, le compte garde son adresse actuelle.`,
              'Vous n’avez rien demandé ? Ignorez ce message : aucun compte n’utilisera cette adresse sans votre action.',
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: `Confirm the new address of your ${MARQUE} account`,
            texte: [
              `Hello ${pseudo},`,
              `You asked for your ${MARQUE} account to use this email address from now on. To confirm, open this link, then select “Confirm my new address”:`,
              lien,
              `The link is valid for ${validite} and can be used only once. Until you confirm, the account keeps its current address.`,
              'Didn’t ask for this? Ignore this message: no account will use this address without your action.',
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
    case 'adresse-modifiee': {
      const lien = exiger(variables.lien, 'lien');
      const contact = exiger(variables.contact, 'contact');
      if (!variables.instant) throw new Error('Gabarit de courriel : variable instant manquante.');
      const quand = momentDe(variables.instant, langue);
      const validite = duree(VALIDITE_LIEN_MINUTES['retablissement-adresse'], langue);
      return langue === 'fr'
        ? {
            sujet: `L’adresse courriel de votre compte ${MARQUE} a été changée`,
            texte: [
              `Bonjour ${pseudo},`,
              `L’adresse courriel de votre compte ${MARQUE} a été changée le ${quand}. Ce message est envoyé à l’ancienne adresse ; les prochains messages iront à la nouvelle.`,
              'Si c’est bien vous, vous n’avez rien à faire.',
              'Si ce n’est pas vous, rétablissez cette adresse sans tarder depuis ce lien. Vous choisirez un nouveau mot de passe, et toutes les sessions ouvertes seront fermées :',
              lien,
              `Le lien est valable ${validite} et ne sert qu’une fois. En cas de difficulté, écrivez à l’équipe ${MARQUE} avec l’adresse courriel qui a reçu ce message :\n${contact}`,
              'Pour votre sécurité, ce message ne contient ni la nouvelle adresse ni votre mot de passe.',
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: `The email address of your ${MARQUE} account was changed`,
            texte: [
              `Hello ${pseudo},`,
              `The email address of your ${MARQUE} account was changed on ${quand}. This message is sent to the previous address; future messages will go to the new one.`,
              'If this was you, there is nothing else to do.',
              'If it wasn’t you, restore this address right away from this link. You will choose a new password, and all open sessions will be signed out:',
              lien,
              `The link is valid for ${validite} and can be used only once. If you have any trouble, use the email address that received this message to write to the ${MARQUE} team:\n${contact}`,
              'For your security, this message contains neither the new address nor your password.',
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
    case 'adresse-retablie': {
      const contact = exiger(variables.contact, 'contact');
      if (!variables.instant) throw new Error('Gabarit de courriel : variable instant manquante.');
      const quand = momentDe(variables.instant, langue);
      return langue === 'fr'
        ? {
            sujet: `Votre compte ${MARQUE} n’utilise plus cette adresse`,
            texte: [
              `Bonjour ${pseudo},`,
              `Le ${quand}, l’adresse précédente de votre compte ${MARQUE} a été rétablie, depuis le lien envoyé à cette adresse précédente après le changement. Le compte n’utilise donc plus cette adresse-ci : ses sessions ont été fermées et son mot de passe a changé.`,
              `Si vous pensez qu’il s’agit d’une erreur, écrivez à l’équipe ${MARQUE} avec l’adresse courriel qui a reçu ce message :\n${contact}`,
              'Pour votre sécurité, ce message ne contient ni l’adresse rétablie ni aucun mot de passe.',
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: `Your ${MARQUE} account no longer uses this address`,
            texte: [
              `Hello ${pseudo},`,
              `On ${quand}, the previous address of your ${MARQUE} account was restored, from the link sent to that previous address after the change. The account therefore no longer uses this address: its sessions were signed out and its password was changed.`,
              `If you think this is a mistake, use the email address that received this message to write to the ${MARQUE} team:\n${contact}`,
              'For your security, this message contains neither the restored address nor any password.',
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
    case 'avis-incident': {
      const avis = variables.avis;
      if (!avis) throw new Error('Gabarit de courriel : variable avis manquante.');
      const rubriques = RUBRIQUES_AVIS.map(
        (rubrique) => `${TITRES_RUBRIQUES[langue][rubrique]}\n${exiger(avis[rubrique], `avis.${rubrique}`)}`,
      );
      const responsable = variables.responsable;
      const contact = responsable === undefined || responsable === '' ? exiger(variables.contact, 'contact') : null;
      return langue === 'fr'
        ? {
            sujet: `Avis d’incident de confidentialité concernant votre compte ${MARQUE}`,
            texte: [
              `Bonjour ${pseudo},`,
              `${MARQUE} vous informe d’un incident de confidentialité qui touche des renseignements liés à votre compte.`,
              ...rubriques,
              contact === null
                ? `Pour en savoir plus, écrivez à la personne responsable de la protection des renseignements personnels de ${MARQUE} :\n${responsable}`
                : `Pour en savoir plus, écrivez à l’équipe ${MARQUE} :\n${contact}`,
              `Pour votre sécurité, ${MARQUE} ne vous demandera jamais votre mot de passe.`,
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: `Privacy incident notice about your ${MARQUE} account`,
            texte: [
              `Hello ${pseudo},`,
              `${MARQUE} is informing you of a privacy incident involving information related to your account.`,
              ...rubriques,
              contact === null
                ? `To learn more, write to the person in charge of the protection of personal information at ${MARQUE}:\n${responsable}`
                : `To learn more, write to the ${MARQUE} team:\n${contact}`,
              `For your security, ${MARQUE} will never ask for your password.`,
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
    case 'moderation': {
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: `Une décision de modération concerne votre compte ${MARQUE}`,
            texte: [
              `Bonjour ${pseudo},`,
              `L’équipe ${MARQUE} a pris une décision de modération sur l’un de vos contenus ou sur votre profil, ou a répondu à votre contestation.`,
              `Pour lire la décision, ses motifs et la façon de la contester, connectez-vous puis ouvrez cette page :\n${lien}`,
              'Pour protéger votre vie privée, ce message ne dit pas de quel contenu il s’agit.',
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: `A moderation decision concerns your ${MARQUE} account`,
            texte: [
              `Hello ${pseudo},`,
              `The ${MARQUE} team made a moderation decision about something you shared or about your profile, or answered your appeal.`,
              `To read the decision, its reasons and how to appeal it, sign in and open this page:\n${lien}`,
              'To protect your privacy, this message does not say what the decision is about.',
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
    case 'avis-club': {
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: `Une notification vous attend sur ${MARQUE}`,
            texte: [
              `Bonjour ${pseudo},`,
              'Une sortie ou un challenge que vous suivez a du nouveau : un changement, une annulation, un rappel ou un nouveau règlement.',
              `Pour le lire, connectez-vous puis ouvrez cette page :\n${lien}`,
              'Pour protéger votre vie privée, ce message ne dit ni quelle sortie, ni quel challenge.',
              'Vous recevez ce message parce que vous l’avez demandé. Pour l’arrêter, décochez le courriel dans les réglages de cette même page.',
              SIGNATURE.fr,
            ].join('\n\n'),
          }
        : {
            sujet: `A notification is waiting for you on ${MARQUE}`,
            texte: [
              `Hello ${pseudo},`,
              'A run or a challenge you follow has news: a change, a cancellation, a reminder or new rules.',
              `To read it, sign in and open this page:\n${lien}`,
              'To protect your privacy, this message does not say which run or which challenge it is about.',
              'You receive this message because you asked for it. To stop it, untick the email in the settings on that same page.',
              SIGNATURE.en,
            ].join('\n\n'),
          };
    }
  }
}
