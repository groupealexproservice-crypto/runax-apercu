/**
 * Modèles transactionnels FR/EN, HTML et texte (responsabilités 40 et 39 — modèles d’assistance).
 *
 * Aucun marketing (LCAP) : chaque message est déclenché par une action du compte ou du contrat. Le message du
 * coach ne cite pas le contenu écrit : il renvoie à l’espace, comme les avis de club. L’assistant automatisé
 * n’est jamais présenté comme un coach. Le nom public vient de MARQUE.
 *
 * La file actuelle des comptes (gabarits.ts) reste en texte seul : les parcours navigateur lisent une seule
 * partie MIME. Ces modèles-ci portent les deux versions, pour SES et pour l’aperçu.
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import { piedLegalHtml, piedLegalTexte, type IdentiteLegale, lireIdentiteLegale } from './identite-legale';

export const MODELES_TRANSACTIONNELS = [
  'confirmation-adresse',
  'reinitialisation-mot-de-passe',
  'activation-totp',
  'bienvenue',
  'confirmation-abonnement',
  'facture-disponible',
  'paiement-refuse',
  'renouvellement-a-venir',
  'annulation',
  'remboursement',
  'export-donnees-pret',
  'suppression-compte',
  'message-coach',
  'assistance-recue',
] as const;

export type ModeleTransactionnel = (typeof MODELES_TRANSACTIONNELS)[number];
export type LangueTransactionnelle = 'fr' | 'en';

export interface VariablesTransactionnelles {
  pseudo: string;
  lien?: string;
  offre?: string;
  echeance?: string;
}

export interface ContenuTransactionnel {
  sujet: string;
  texte: string;
  html: string;
}

function exiger(valeur: string | undefined, nom: string): string {
  if (valeur === undefined || valeur.trim() === '') {
    throw new Error(`Modèle transactionnel : variable ${nom} manquante.`);
  }
  return valeur;
}

function echapper(texte: string): string {
  return texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function paragraphe(texte: string): string {
  return `<p style="margin:0 0 12px;line-height:1.5">${echapper(texte)}</p>`;
}

function lienHtml(lien: string): string {
  const sur = echapper(lien);
  return `<p style="margin:0 0 12px"><a href="${sur}">${sur}</a></p>`;
}

interface Brouillon {
  sujet: string;
  lignes: string[];
  lien?: string;
}

function brouillon(
  modele: ModeleTransactionnel,
  langue: LangueTransactionnelle,
  variables: VariablesTransactionnelles,
): Brouillon {
  const pseudo = exiger(variables.pseudo, 'pseudo');
  const salut = langue === 'fr' ? `Bonjour ${pseudo},` : `Hello ${pseudo},`;
  const ignore =
    langue === 'fr'
      ? 'Vous n’êtes pas à l’origine de cette demande ? Ignorez ce message.'
      : 'Didn’t request this? Ignore this message.';
  const signature =
    langue === 'fr'
      ? `${MARQUE}\nMessage automatique : merci de ne pas y répondre.`
      : `${MARQUE}\nAutomated message: please do not reply.`;

  switch (modele) {
    case 'confirmation-adresse': {
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: `Confirmez votre adresse courriel ${MARQUE}`,
            lien,
            lignes: [
              salut,
              `Pour confirmer l’adresse de votre compte ${MARQUE}, ouvrez ce lien :`,
              lien,
              'Le lien ne sert qu’une fois.',
              ignore,
              signature,
            ],
          }
        : {
            sujet: `Confirm your ${MARQUE} email address`,
            lien,
            lignes: [
              salut,
              `To confirm the address of your ${MARQUE} account, open this link:`,
              lien,
              'The link can be used only once.',
              ignore,
              signature,
            ],
          };
    }
    case 'reinitialisation-mot-de-passe': {
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: `Réinitialiser votre mot de passe ${MARQUE}`,
            lien,
            lignes: [
              salut,
              `Une réinitialisation du mot de passe a été demandée pour votre compte ${MARQUE}. Ouvrez ce lien :`,
              lien,
              'Ce message ne contient jamais votre mot de passe.',
              ignore,
              signature,
            ],
          }
        : {
            sujet: `Reset your ${MARQUE} password`,
            lien,
            lignes: [
              salut,
              `A password reset was requested for your ${MARQUE} account. Open this link:`,
              lien,
              'This message never contains your password.',
              ignore,
              signature,
            ],
          };
    }
    case 'activation-totp': {
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: `Le second facteur de votre compte ${MARQUE} a été activé`,
            lien,
            lignes: [
              salut,
              `Le second facteur (application d’authentification) de votre compte ${MARQUE} a été activé.`,
              'Si c’est bien vous, vous n’avez rien à faire.',
              `Si ce n’est pas vous, ouvrez tout de suite la page de sécurité :`,
              lien,
              signature,
            ],
          }
        : {
            sujet: `Two-factor authentication was turned on for your ${MARQUE} account`,
            lien,
            lignes: [
              salut,
              `Two-factor authentication (authenticator app) was turned on for your ${MARQUE} account.`,
              'If this was you, there is nothing else to do.',
              'If it wasn’t you, open the security page right away:',
              lien,
              signature,
            ],
          };
    }
    case 'bienvenue':
      return langue === 'fr'
        ? {
            sujet: `Bienvenue sur ${MARQUE}`,
            lignes: [
              salut,
              `Votre compte ${MARQUE} est prêt. Vous pouvez confirmer votre adresse, puis ouvrir votre espace.`,
              'Ce message ne présente aucune offre commerciale.',
              signature,
            ],
          }
        : {
            sujet: `Welcome to ${MARQUE}`,
            lignes: [
              salut,
              `Your ${MARQUE} account is ready. You can confirm your address, then open your space.`,
              'This message contains no commercial offer.',
              signature,
            ],
          };
    case 'confirmation-abonnement': {
      const offre = exiger(variables.offre, 'offre');
      return langue === 'fr'
        ? {
            sujet: `Votre abonnement ${MARQUE} est confirmé`,
            lignes: [
              salut,
              `L’abonnement ${offre} de votre compte ${MARQUE} est confirmé.`,
              'Vous pouvez le gérer depuis votre espace. Ce message n’est pas une publicité.',
              signature,
            ],
          }
        : {
            sujet: `Your ${MARQUE} subscription is confirmed`,
            lignes: [
              salut,
              `The ${offre} subscription on your ${MARQUE} account is confirmed.`,
              'You can manage it from your space. This message is not an advertisement.',
              signature,
            ],
          };
    }
    case 'facture-disponible': {
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: `Votre facture ${MARQUE} est disponible`,
            lien,
            lignes: [
              salut,
              `Une facture de votre compte ${MARQUE} est disponible. Ouvrez cette page :`,
              lien,
              signature,
            ],
          }
        : {
            sujet: `Your ${MARQUE} invoice is available`,
            lien,
            lignes: [salut, `An invoice for your ${MARQUE} account is available. Open this page:`, lien, signature],
          };
    }
    case 'paiement-refuse': {
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: `Le paiement de votre abonnement ${MARQUE} a été refusé`,
            lien,
            lignes: [
              salut,
              `Le paiement de votre abonnement ${MARQUE} a été refusé. Pour mettre à jour le moyen de paiement, ouvrez :`,
              lien,
              signature,
            ],
          }
        : {
            sujet: `Payment for your ${MARQUE} subscription was declined`,
            lien,
            lignes: [
              salut,
              `Payment for your ${MARQUE} subscription was declined. To update the payment method, open:`,
              lien,
              signature,
            ],
          };
    }
    case 'renouvellement-a-venir': {
      const echeance = exiger(variables.echeance, 'echeance');
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: `Votre abonnement ${MARQUE} sera renouvelé`,
            lien,
            lignes: [
              salut,
              `Votre abonnement ${MARQUE} sera renouvelé le ${echeance}. Pour le gérer, ouvrez :`,
              lien,
              signature,
            ],
          }
        : {
            sujet: `Your ${MARQUE} subscription will renew`,
            lien,
            lignes: [
              salut,
              `Your ${MARQUE} subscription will renew on ${echeance}. To manage it, open:`,
              lien,
              signature,
            ],
          };
    }
    case 'annulation':
      return langue === 'fr'
        ? {
            sujet: `Votre abonnement ${MARQUE} est annulé`,
            lignes: [
              salut,
              `L’abonnement de votre compte ${MARQUE} est annulé. L’accès payant s’arrête à la fin de la période déjà réglée.`,
              ignore,
              signature,
            ],
          }
        : {
            sujet: `Your ${MARQUE} subscription is cancelled`,
            lignes: [
              salut,
              `The subscription on your ${MARQUE} account is cancelled. Paid access ends when the period already paid for ends.`,
              ignore,
              signature,
            ],
          };
    case 'remboursement':
      return langue === 'fr'
        ? {
            sujet: `Un remboursement ${MARQUE} a été enregistré`,
            lignes: [
              salut,
              `Un remboursement lié à votre compte ${MARQUE} a été enregistré. Le délai d’affichage dépend de votre établissement.`,
              signature,
            ],
          }
        : {
            sujet: `A ${MARQUE} refund was recorded`,
            lignes: [
              salut,
              `A refund related to your ${MARQUE} account was recorded. When it appears depends on your financial institution.`,
              signature,
            ],
          };
    case 'export-donnees-pret': {
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: `Votre export de données ${MARQUE} est prêt`,
            lien,
            lignes: [
              salut,
              `L’export des données de votre compte ${MARQUE} est prêt. Connectez-vous, puis ouvrez :`,
              lien,
              'Le fichier n’est pas joint à ce message.',
              signature,
            ],
          }
        : {
            sujet: `Your ${MARQUE} data export is ready`,
            lien,
            lignes: [
              salut,
              `The data export for your ${MARQUE} account is ready. Sign in, then open:`,
              lien,
              'The file is not attached to this message.',
              signature,
            ],
          };
    }
    case 'suppression-compte':
      return langue === 'fr'
        ? {
            sujet: `Votre compte ${MARQUE} a été supprimé`,
            lignes: [salut, `La suppression de votre compte ${MARQUE} a été enregistrée.`, ignore, signature],
          }
        : {
            sujet: `Your ${MARQUE} account was deleted`,
            lignes: [salut, `Deletion of your ${MARQUE} account was recorded.`, ignore, signature],
          };
    case 'message-coach': {
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: `Un message de votre athlète et coach vous attend sur ${MARQUE}`,
            lien,
            lignes: [
              salut,
              'Votre athlète et coach vous a écrit. Pour lire le message, connectez-vous puis ouvrez :',
              lien,
              'Pour protéger votre vie privée, ce courriel ne reprend pas le texte du message.',
              'L’assistant automatisé n’est pas un coach et n’envoie pas ce message.',
              signature,
            ],
          }
        : {
            sujet: `A message from your athlete and coach is waiting on ${MARQUE}`,
            lien,
            lignes: [
              salut,
              'Your athlete and coach wrote to you. To read the message, sign in and open:',
              lien,
              'To protect your privacy, this email does not include the message text.',
              'The automated assistant is not a coach and does not send this message.',
              signature,
            ],
          };
    }
    case 'assistance-recue': {
      const lien = exiger(variables.lien, 'lien');
      return langue === 'fr'
        ? {
            sujet: `Votre demande d’assistance ${MARQUE} a été reçue`,
            lien,
            lignes: [
              salut,
              `L’équipe ${MARQUE} a reçu votre demande d’assistance. Pour la suivre, ouvrez :`,
              lien,
              'Ce message ne contient pas le texte de votre demande.',
              signature,
            ],
          }
        : {
            sujet: `Your ${MARQUE} support request was received`,
            lien,
            lignes: [
              salut,
              `The ${MARQUE} team received your support request. To follow it, open:`,
              lien,
              'This message does not include the text of your request.',
              signature,
            ],
          };
    }
  }
}

/** Compose le sujet, le texte et le HTML, pied légal compris. */
export function composerModeleTransactionnel(
  modele: ModeleTransactionnel,
  langue: LangueTransactionnelle,
  variables: VariablesTransactionnelles,
  identite: IdentiteLegale = lireIdentiteLegale(),
): ContenuTransactionnel {
  const brouille = brouillon(modele, langue, variables);
  const texte = `${brouille.lignes.join('\n\n')}\n\n${piedLegalTexte(langue, identite)}`;
  const corpsHtml = brouille.lignes
    .map((ligne) => (brouille.lien && ligne === brouille.lien ? lienHtml(ligne) : paragraphe(ligne)))
    .join('');
  const html =
    `<!DOCTYPE html><html lang="${langue}"><body style="font-family:sans-serif;color:#1b1f27">` +
    `<p style="font-weight:700">${echapper(MARQUE)}</p>${corpsHtml}${piedLegalHtml(langue, identite)}</body></html>`;
  return { sujet: brouille.sujet, texte, html };
}
