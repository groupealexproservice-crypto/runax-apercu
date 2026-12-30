/**
 * Ce qu'un formulaire répond quand le stockage ne répond plus (lib/actions/panne-stockage.ts). « Rien n'a changé » ne se
 * lit que si c'est certain ; sinon la réponse dit où vérifier avant de recommencer.
 */
import { textesParLangue } from '../typographie';

/** Rien n'était commencé : ce que la personne a à refaire. */
export type DebutPanne =
  'saisie' | 'geste' | 'motDePasse' | 'code' | 'motDePasseEtCode' | 'connexion' | 'codeConnexion' | 'paiement';

/** L'enregistrement était lancé et sa réponse n'est pas arrivée : ce qui est incertain, et où le vérifier. */
export type SujetPanne =
  | 'geste'
  | 'saisie'
  | 'suppression'
  | 'creation'
  | 'envoi'
  | 'publication'
  | 'reglage'
  | 'choix'
  | 'compte'
  | 'connexion'
  | 'code'
  | 'politique'
  | 'suppressionCompte'
  | 'motDePasse'
  | 'reinitialisation'
  | 'retablissement'
  | 'lien'
  | 'adresse'
  | 'changementAdresse'
  | 'preparationFacteur'
  | 'activationFacteur'
  | 'retraitFacteur'
  | 'accord'
  | 'retraitAccord'
  | 'retraitAcces'
  | 'message'
  | 'signalement'
  | 'blocage'
  | 'programme'
  | 'partage'
  | 'sortie'
  | 'plan'
  | 'objectif'
  | 'rapport'
  | 'comparaison'
  | 'strategie'
  | 'club'
  | 'invitation'
  | 'organisation'
  | 'demandePartenariat'
  | 'equipe'
  | 'avisIncident'
  | 'tirage'
  | 'compteParEquipe';

export interface TextesPannes {
  avant: Record<DebutPanne, string>;
  incertain: Record<SujetPanne, string>;
  /** Suit un résultat incertain quand le formulaire rend la saisie. */
  saisieGardee: string;
  /** Page de connexion, après une déconnexion que le service n'a pas confirmée. */
  deconnexion: string;
  /** Page courte, à la place d'un fichier qui n'a pas pu se préparer. */
  telechargement: { titre: string; texte: string };
}

const verifier = (quoi: string, ou: string) =>
  `Nous ne pouvons pas confirmer ${quoi}. Lorsque le service revient, vérifiez ${ou} avant de recommencer.`;
const check = (what: string, where: string) =>
  `We cannot confirm ${what}. When the service is back, check ${where} before trying again.`;

export const textesPannes = textesParLangue<TextesPannes>({
  fr: {
    avant: {
      saisie:
        'Le service est momentanément indisponible. Rien n’a été enregistré, et votre saisie est toujours ici : réessayez dans quelques minutes.',
      geste: 'Le service est momentanément indisponible. Rien n’a changé : réessayez dans quelques minutes.',
      motDePasse:
        'Le service est momentanément indisponible. Rien n’a changé : réessayez dans quelques minutes. Par sécurité, le mot de passe est à retaper.',
      code: 'Le service est momentanément indisponible. Rien n’a changé : réessayez dans quelques minutes, avec un nouveau code.',
      motDePasseEtCode:
        'Le service est momentanément indisponible. Rien n’a changé : réessayez dans quelques minutes. Le mot de passe est à retaper, avec un nouveau code.',
      connexion:
        'Le service est momentanément indisponible : vous n’êtes pas connecté. Retapez votre mot de passe dans quelques minutes.',
      codeConnexion:
        'Le service est momentanément indisponible : vous n’êtes pas connecté. Réessayez dans quelques minutes, avec un nouveau code.',
      paiement: 'Le service est momentanément indisponible. Rien n’a été payé : réessayez dans quelques minutes.',
    },
    incertain: {
      geste: verifier('que c’est fait', 'cette page'),
      saisie: verifier('l’enregistrement', 'cette page dans un nouvel onglet'),
      suppression: verifier('la suppression', 'cette page'),
      creation: verifier('la création', 'la liste dans un nouvel onglet'),
      envoi: verifier('l’envoi', 'cette page dans un nouvel onglet'),
      publication: verifier('la publication', 'cette page dans un nouvel onglet'),
      reglage: verifier('ce réglage', 'cette page dans un nouvel onglet'),
      choix: verifier('votre choix', 'cette page dans un nouvel onglet'),
      compte:
        'Nous ne pouvons pas confirmer la création de votre compte. Dans quelques minutes, vérifiez-le en vous connectant avec cette adresse et ce mot de passe, avant de recommencer.',
      connexion:
        'Le service est momentanément indisponible : vous n’êtes pas connecté. Retapez votre mot de passe dans quelques minutes.',
      code: 'Le code n’a pas pu être vérifié : vous n’êtes pas connecté. Dans quelques minutes, recommencez avec votre mot de passe, puis un nouveau code.',
      politique:
        'Nous ne pouvons pas confirmer votre accord. Lorsque le service revient, vérifiez en rechargeant cette page si elle vous le demande encore.',
      suppressionCompte:
        'Nous ne pouvons pas confirmer la suppression de votre compte. Lorsque le service revient, vérifiez en vous connectant : si le compte s’ouvre encore, il n’est pas supprimé.',
      motDePasse:
        'Nous ne pouvons pas confirmer le nouveau mot de passe. Lorsque le service revient, vérifiez-le en vous connectant ; s’il est refusé, l’ancien reste le bon.',
      reinitialisation:
        'Nous ne pouvons pas confirmer le nouveau mot de passe. Lorsque le service revient, vérifiez-le en vous connectant ; s’il est refusé, demandez un nouveau lien.',
      retablissement:
        'Nous ne pouvons pas confirmer le retour à votre ancienne adresse. Lorsque le service revient, vérifiez en vous connectant avec elle et le nouveau mot de passe ; si c’est refusé, rouvrez le lien reçu.',
      lien: 'Nous ne pouvons pas confirmer l’envoi d’un lien. Dans quelques minutes, vérifiez vos courriels avant d’en redemander un.',
      adresse: verifier('cette adresse', 'son état dans Mon espace, page Sécurité,'),
      changementAdresse: verifier('ce changement', 'l’adresse affichée sur cette page'),
      preparationFacteur:
        'Nous ne pouvons pas confirmer la préparation, et aucune clé n’a pu vous être montrée. Lorsque le service revient, vérifiez cette page, puis recommencez : la nouvelle clé remplacera l’autre.',
      activationFacteur:
        'Nous ne pouvons pas confirmer l’activation. Gardez votre application et vos codes de secours. Lorsque le service revient, vérifiez cette page ; elle peut vous demander de vous reconnecter.',
      retraitFacteur:
        'Nous ne pouvons pas confirmer le retrait. Gardez votre application et vos codes de secours. Lorsque le service revient, vérifiez cette page avant de recommencer.',
      accord: verifier('que votre accord est enregistré', 'cette page dans un nouvel onglet'),
      retraitAccord:
        'Nous ne pouvons pas confirmer le retrait : considérez que votre accord est encore en vigueur. Lorsque le service revient, vérifiez cette page et recommencez s’il y figure encore.',
      retraitAcces:
        'Nous ne pouvons pas confirmer le retrait : considérez que l’accès est encore ouvert. Lorsque le service revient, vérifiez cette page et recommencez s’il y figure encore.',
      message: verifier('l’envoi de votre message', 'la conversation dans un nouvel onglet'),
      signalement:
        'Nous ne pouvons pas confirmer l’envoi du signalement. Lorsque le service revient, vérifiez vos précisions et renvoyez-le : s’il est déjà arrivé, la page vous le dira.',
      blocage: verifier('ce changement', 'les membres bloqués dans Mon espace, page Profil,'),
      programme: verifier('l’enregistrement du programme', 'la page de l’athlète dans un nouvel onglet'),
      partage: verifier('ce changement', 'sur cette page qui voit la sortie'),
      sortie: verifier('ce changement', 'cette sortie dans votre journal'),
      plan: verifier('ce changement', 'vos plans'),
      objectif: verifier('ce changement', 'vos objectifs'),
      rapport: verifier('ce changement', 'vos rapports dans un nouvel onglet'),
      comparaison: verifier('ce changement', 'le comparateur dans un nouvel onglet'),
      strategie: verifier('ce changement', 'vos stratégies gardées dans un nouvel onglet'),
      club: verifier('ce changement', 'la page du club'),
      invitation:
        'Nous ne pouvons pas confirmer la création de l’invitation, et son lien n’a pas pu être montré. Lorsque le service revient, vérifiez la liste : retirez l’invitation si elle y figure, puis créez-en une autre.',
      organisation: verifier('ce changement', 'la page de l’organisation'),
      demandePartenariat:
        'Nous ne pouvons pas confirmer l’arrivée de votre demande. Dans quelques minutes, vérifiez votre texte et renvoyez-la : l’équipe écartera un double.',
      equipe: verifier('ce geste', 'cette page dans un nouvel onglet'),
      avisIncident:
        'Nous ne pouvons pas confirmer l’envoi de l’avis. Ne le renvoyez pas tout de suite : lorsque le service revient, vérifiez son état dans la liste des avis.',
      tirage:
        'Nous ne pouvons pas confirmer ce geste. Ne le refaites pas tout de suite : lorsque le service revient, vérifiez cette page dans un nouvel onglet.',
      compteParEquipe:
        'Nous ne pouvons pas confirmer la suppression de ce compte. Lorsque le service revient, vérifiez en cherchant de nouveau le compte, avant de recommencer.',
    },
    saisieGardee: 'Votre saisie est toujours ici.',
    telechargement: {
      titre: 'Téléchargement impossible pour le moment',
      texte:
        'Le service est momentanément indisponible. Aucun fichier n’a été préparé et rien n’a changé dans votre compte. Revenez à la page précédente, puis réessayez dans quelques minutes.',
    },
    deconnexion:
      'Vous êtes déconnecté sur cet appareil, mais le service ne répondait pas : la session n’est peut-être pas fermée de son côté. Dans le doute, changez votre mot de passe lorsqu’il revient : toutes vos sessions seront fermées.',
  },
  en: {
    avant: {
      saisie:
        'The service is unavailable for the moment. Nothing was saved, and your entries are still here: try again in a few minutes.',
      geste: 'The service is unavailable for the moment. Nothing has changed: try again in a few minutes.',
      motDePasse:
        'The service is unavailable for the moment. Nothing has changed: try again in a few minutes. For security, the password must be typed again.',
      code: 'The service is unavailable for the moment. Nothing has changed: try again in a few minutes, with a new code.',
      motDePasseEtCode:
        'The service is unavailable for the moment. Nothing has changed: try again in a few minutes. The password must be typed again, with a new code.',
      connexion:
        'The service is unavailable for the moment: you are not signed in. Type your password again in a few minutes.',
      codeConnexion:
        'The service is unavailable for the moment: you are not signed in. Try again in a few minutes, with a new code.',
      paiement: 'The service is unavailable for the moment. Nothing was paid: try again in a few minutes.',
    },
    incertain: {
      geste: check('that this was done', 'this page'),
      saisie: check('that this was saved', 'this page in a new tab'),
      suppression: check('the deletion', 'this page'),
      creation: check('that this was created', 'the list in a new tab'),
      envoi: check('that this was sent', 'this page in a new tab'),
      publication: check('that this was posted', 'this page in a new tab'),
      reglage: check('this setting', 'this page in a new tab'),
      choix: check('your choice', 'this page in a new tab'),
      compte:
        'We cannot confirm that your account was created. In a few minutes, check by signing in with this address and this password, before trying again.',
      connexion:
        'The service is unavailable for the moment: you are not signed in. Type your password again in a few minutes.',
      code: 'The code could not be checked: you are not signed in. In a few minutes, start again with your password, then a new code.',
      politique:
        'We cannot confirm your agreement. When the service is back, reload this page and check whether it still asks for it.',
      suppressionCompte:
        'We cannot confirm that your account was deleted. When the service is back, check by signing in: if the account still opens, it is not deleted.',
      motDePasse:
        'We cannot confirm the new password. When the service is back, check it by signing in; if it is refused, the old one still works.',
      reinitialisation:
        'We cannot confirm the new password. When the service is back, check it by signing in; if it is refused, ask for a new link.',
      retablissement:
        'We cannot confirm the return to your old address. When the service is back, check by signing in with it and the new password; if that is refused, open the link you received again.',
      lien: 'We cannot confirm that a link was sent. In a few minutes, check your email before asking for another one.',
      adresse: check('this address', 'its status in My space, on the Security page,'),
      changementAdresse: check('this change', 'the address shown on this page'),
      preparationFacteur:
        'We cannot confirm the preparation, and no key could be shown to you. When the service is back, check this page, then start again: the new key will replace the other one.',
      activationFacteur:
        'We cannot confirm the activation. Keep your app and your recovery codes. When the service is back, check this page; it may ask you to sign in again.',
      retraitFacteur:
        'We cannot confirm the removal. Keep your app and your recovery codes. When the service is back, check this page before trying again.',
      accord: check('that your consent was recorded', 'this page in a new tab'),
      retraitAccord:
        'We cannot confirm the withdrawal: consider your consent still in force. When the service is back, check this page and try again if it is still shown.',
      retraitAcces:
        'We cannot confirm the removal: consider the access still open. When the service is back, check this page and try again if it is still shown.',
      message: check('that your message was sent', 'the conversation in a new tab'),
      signalement:
        'We cannot confirm that the report was sent. When the service is back, check your details and send it again: if it already arrived, the page will tell you.',
      blocage: check('this change', 'the blocked members in My space, on the Profile page,'),
      programme: check('that the programme was saved', 'the athlete’s page in a new tab'),
      partage: check('this change', 'on this page who can see the run'),
      sortie: check('this change', 'this run in your log'),
      plan: check('this change', 'your plans'),
      objectif: check('this change', 'your goals'),
      rapport: check('this change', 'your reports in a new tab'),
      comparaison: check('this change', 'the comparison page in a new tab'),
      strategie: check('this change', 'your saved strategies in a new tab'),
      club: check('this change', 'the club page'),
      invitation:
        'We cannot confirm that the invitation was created, and its link could not be shown. When the service is back, check the list: remove the invitation if it is there, then create another one.',
      organisation: check('this change', 'the organisation page'),
      demandePartenariat:
        'We cannot confirm that your request arrived. In a few minutes, check your text and send it again: the team will set a duplicate aside.',
      equipe: check('this action', 'this page in a new tab'),
      avisIncident:
        'We cannot confirm that the notice was sent. Do not send it again right away: when the service is back, check its status in the list of notices.',
      tirage:
        'We cannot confirm this action. Do not repeat it right away: when the service is back, check this page in a new tab.',
      compteParEquipe:
        'We cannot confirm that this account was deleted. When the service is back, check by searching for the account again, before trying again.',
    },
    saisieGardee: 'Your entries are still here.',
    telechargement: {
      titre: 'Download unavailable right now',
      texte:
        'The service is temporarily unavailable. No file was prepared and nothing changed in your account. Go back to the previous page, then try again in a few minutes.',
    },
    deconnexion:
      'You are signed out on this device, but the service was not responding: the session may not be closed on its side. If in doubt, change your password when it is back: all your sessions will be closed.',
  },
});
