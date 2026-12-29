/**
 * Textes de Mon espace, troisième partie : confidentialité et données (page, accord « sante » et suppression du
 * compte), par langue. Même type dans les deux langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts
 * vérifie qu'aucun n'est vide et que les marques « {nom} » sont les mêmes. Le titre et le texte de l'accord lui-même
 * sont versionnés à part (lib/domain/consentements.ts), comme le mot à écrire pour supprimer le compte
 * (lib/domain/comptes.ts) ; les réponses des actions sont dans messages/*.json (« consents », « account »). Traduction à
 * relire (docs/a-confirmer.md, point 7).
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesConfidentialite {
  page: {
    metaTitre: string;
    titre: string;
    lead: string;
    fil: string;
    exportTitre: string;
    exportTexte: string;
    exportBouton: string;
    santeTitre: string;
    santeTexte: string;
    /** Bilans de récupération (accord « recuperation », migration 0019). */
    recuperationTitre: string;
    recuperationTexte: string;
    historiqueTitre: string;
    historiqueAucun: string;
    historiqueLegende: string;
    colonneAccord: string;
    colonneVersion: string;
    colonneDonne: string;
    colonneRetire: string;
    /** Marque « {date} » : date et heure de la fin de l’accord, dans la langue de la page. */
    finRemplacement: string;
    finRetrait: string;
    finInconnue: string;
    enCours: string;
    visibiliteTitre: string;
    /** Ce que voient les autres membres : quatre points, dans le même ordre. */
    visibilite: readonly [string, string, string, string, string];
    suppressionTitre: string;
    suppressionTexte: string;
    politique: string;
  };
  accordRecuperation: {
    /** Marque « {date} » : date et heure de l'accord, dans la langue de la page. */
    donne: string;
    /** Bilans gardés, accordé au nombre (marque « {n} »). */
    bilans: Formes;
    aucunBilan: string;
    aucun: string;
    aucunSuite: string;
    texteChange: string;
    caseAccord: string;
    donner: string;
    retraitTexte: string;
    retirer: string;
  };
  accordSante: {
    /** Marque « {date} » : date et heure de l'accord, dans la langue de la page. */
    donne: string;
    /** Sorties qui portent une fréquence cardiaque, accordé au nombre (marque « {n} »). */
    sorties: Formes;
    aucuneSortie: string;
    aucun: string;
    aucunSuite: string;
    texteChange: string;
    caseAccord: string;
    donner: string;
    retraitTexte: string;
    retirer: string;
  };
  /** Commentaires qu'une reprise de sauvegarde a suspendus : la personne les remet tous, ou les efface tous. */
  commentairesSuspendus: {
    titre: string;
    nombre: Formes;
    texte: string;
    remettreTexte: string;
    remettre: string;
    effacerTexte: string;
    effacer: string;
  };
  suppression: {
    /** Marque « {mot} » : le mot de la langue de la page (MOTS_CONFIRMATION_SUPPRESSION). */
    libelle: string;
    indice: string;
    enCours: string;
    bouton: string;
  };
}

const fr: TextesConfidentialite = {
  page: {
    metaTitre: 'Confidentialité et données',
    titre: 'Confidentialité et données',
    lead: 'Vous pouvez consulter vos données, les emporter ou supprimer votre compte.',
    fil: 'Confidentialité',
    exportTitre: 'Exporter mes données',
    exportTexte:
      'Un fichier JSON contient votre compte, vos sorties, vos commentaires, vos bravos, vos blocages et l’historique de vos accords. Le mot de passe et les jetons de session n’y figurent jamais.',
    exportBouton: 'Télécharger mes données (JSON)',
    santeTitre: 'Données de santé',
    santeTexte: `Les fichiers de montre contiennent souvent la fréquence cardiaque. ${MARQUE} ne la garde qu’avec votre accord exprès, et elle n’est visible que par vous.`,
    recuperationTitre: 'Bilans de récupération',
    recuperationTexte:
      'Le bilan du jour (fatigue, sommeil, note) est facultatif. Il demande votre accord exprès, que vous pouvez retirer à tout moment.',
    historiqueTitre: 'Historique de mes accords',
    historiqueAucun: 'Aucun accord particulier pour l’instant.',
    historiqueLegende: 'Accords donnés, avec la version du texte lu (dates à l’heure de Montréal)',
    colonneAccord: 'Accord',
    colonneVersion: 'Version',
    colonneDonne: 'Donné le',
    colonneRetire: 'Fin de l’accord',
    finRemplacement: 'Remplacé le {date}',
    finRetrait: 'Retiré le {date}',
    finInconnue: 'Fin le {date} (Cause inconnue)',
    enCours: 'En cours',
    visibiliteTitre: 'Ce que voient les autres membres',
    visibilite: [
      'Vos sorties : seulement celles que vous partagez, avec leur titre, leurs chiffres et leurs notes.',
      'Votre profil : seulement s’il est public.',
      'Aucune position GPS et aucun dessin du tracé : seulement le résumé de la sortie.',
      'Aucune donnée de santé : ni votre fréquence cardiaque, ni vos bilans de récupération, ni vos alertes.',
      'Dans le classement d’un club ou d’un challenge que vous rejoignez : votre pseudo et le total de vos sorties partagées.',
    ],
    suppressionTitre: 'Supprimer mon compte',
    suppressionTexte:
      'La suppression est définitive. Elle efface votre compte, vos sorties, vos commentaires, vos bravos, vos blocages, vos bilans, vos messages avec un coach, les challenges et les événements que vous avez créés, et l’historique de vos accords. Les signalements que vous avez envoyés sont retirés. Un club dont vous êtes responsable passe au membre le plus ancien ; sans autre membre, il est supprimé.',
    politique: 'Lire la politique de confidentialité',
  },
  accordRecuperation: {
    donne: 'Accord donné le {date} (heure de Montréal).',
    bilans: { un: '{n} bilan est gardé.', plusieurs: '{n} bilans sont gardés.' },
    aucunBilan: 'Aucun bilan n’est encore gardé.',
    aucun: 'Aucun accord pour les bilans de récupération.',
    aucunSuite: 'Aucun bilan de récupération n’est gardé et aucune alerte de santé n’est calculée.',
    texteChange:
      'Le texte a changé depuis votre accord. Relisez-le, puis donnez de nouveau votre accord pour garder vos prochains bilans.',
    caseAccord: `J’accepte que ${MARQUE} garde mes bilans de récupération et calcule des alertes de santé, aux conditions ci-dessus.`,
    donner: 'Accepter les bilans de récupération',
    retraitTexte:
      'Retirer l’accord efface tout de suite vos bilans, les alertes de santé et les messages automatiques qui les citent.',
    retirer: 'Retirer l’accord des bilans',
  },
  accordSante: {
    donne: 'Accord donné le {date} (heure de Montréal).',
    sorties: {
      un: '{n} sortie porte une fréquence cardiaque.',
      plusieurs: '{n} sorties portent une fréquence cardiaque.',
    },
    aucuneSortie: 'Aucune sortie ne porte encore de fréquence cardiaque.',
    aucun: 'Aucun accord.',
    aucunSuite: 'La fréquence cardiaque de vos fichiers n’est pas gardée.',
    texteChange:
      'Le texte a changé depuis votre accord. Relisez-le : pour que vos prochains imports gardent la fréquence cardiaque, donnez de nouveau votre accord.',
    caseAccord: `J’accepte que ${MARQUE} garde la fréquence cardiaque de mes sorties importées, aux conditions ci-dessus.`,
    donner: 'Donner mon accord',
    retraitTexte:
      'Retirer l’accord efface tout de suite la fréquence cardiaque de toutes vos sorties. Les sorties elles-mêmes restent dans votre journal.',
    retirer: 'Retirer mon accord',
  },
  commentairesSuspendus: {
    titre: 'Vos commentaires suspendus',
    nombre: { un: '{n} commentaire est suspendu.', plusieurs: '{n} commentaires sont suspendus.' },
    texte: `Le site a été remis en route depuis une sauvegarde. Elle ne dit pas lesquels vous aviez supprimés depuis : aucun n’est effacé, mais personne d’autre ne les lit, sauf l’équipe ${MARQUE} si un signalement les vise encore. Choisissez pour tous à la fois.`,
    remettreTexte:
      'Une fois remis, ils se lisent de nouveau là où vous les aviez écrits. Un commentaire masqué par l’équipe le reste, et une personne qu’un blocage sépare de vous ne les lit pas.',
    remettre: 'Remettre tous mes commentaires',
    effacerTexte:
      'Une fois effacés, ils ne reviennent pas. Ceux que vous avez écrits depuis restent en place. Pour garder leur texte, téléchargez d’abord vos données, plus haut.',
    effacer: 'Effacer mes commentaires suspendus',
  },
  suppression: {
    libelle: 'Écrivez {mot} pour confirmer',
    indice: 'Votre compte, vos sorties, vos commentaires et vos bravos seront effacés. Cette action est définitive.',
    enCours: 'Suppression…',
    bouton: 'Supprimer mon compte',
  },
};

const en: TextesConfidentialite = {
  page: {
    metaTitre: 'Privacy and data',
    titre: 'Privacy and data',
    lead: 'You can view your data, take it with you or delete your account.',
    fil: 'Privacy',
    exportTitre: 'Export my data',
    exportTexte:
      'A JSON file contains your account, your runs, your comments, your kudos, your blocks and the history of your consents. The password and session tokens are never included.',
    exportBouton: 'Download my data (JSON)',
    santeTitre: 'Health data',
    santeTexte: `Watch files often contain heart rate. ${MARQUE} keeps it only with your express consent, and it is visible only to you.`,
    recuperationTitre: 'Recovery check-ins',
    recuperationTexte:
      'The daily check-in (fatigue, sleep, note) is optional. It requires your express consent, which you can withdraw at any time.',
    historiqueTitre: 'History of my consents',
    historiqueAucun: 'No specific consent yet.',
    historiqueLegende: 'Consents given, with the version of the text read (dates in Montréal time)',
    colonneAccord: 'Consent',
    colonneVersion: 'Version',
    colonneDonne: 'Given on',
    colonneRetire: 'End of consent',
    finRemplacement: 'Replaced on {date}',
    finRetrait: 'Withdrawn on {date}',
    finInconnue: 'Ended on {date} (Reason unknown)',
    enCours: 'Active',
    visibiliteTitre: 'What other members see',
    visibilite: [
      'Your runs: only those you share, with their title, figures and notes.',
      'Your profile: only if it is public.',
      'No GPS position and no drawing of the route: only the summary of the run.',
      'No health data: not your heart rate, your recovery check-ins or your alerts.',
      'In the ranking of a club or a challenge you join: your username and the total of the runs you share.',
    ],
    suppressionTitre: 'Delete my account',
    suppressionTexte:
      'Deletion is permanent. It erases your account, your runs, your comments, your kudos, your blocks, your check-ins, your messages with a coach, the challenges and events you created, and the history of your consents. The reports you sent are removed. A club you are responsible for passes to its longest-standing member; with no other member, it is deleted.',
    politique: 'Read the privacy policy',
  },
  accordRecuperation: {
    donne: 'Consent given on {date} (Montréal time).',
    bilans: { un: '{n} check-in is kept.', plusieurs: '{n} check-ins are kept.' },
    aucunBilan: 'No check-in is kept yet.',
    aucun: 'No consent for recovery check-ins.',
    aucunSuite: 'No recovery check-in is kept and no health alert is calculated.',
    texteChange:
      'The text has changed since your consent. Read it again, then give your consent again to keep your next check-ins.',
    caseAccord: `I agree that ${MARQUE} keeps my recovery check-ins and calculates health alerts, under the conditions above.`,
    donner: 'Accept recovery check-ins',
    retraitTexte:
      'Withdrawing consent immediately erases your check-ins, the health alerts and the automatic messages that mention them.',
    retirer: 'Withdraw check-in consent',
  },
  accordSante: {
    donne: 'Consent given on {date} (Montréal time).',
    sorties: {
      un: '{n} run has heart rate data.',
      plusieurs: '{n} runs have heart rate data.',
    },
    aucuneSortie: 'No run has heart rate data yet.',
    aucun: 'No consent.',
    aucunSuite: 'The heart rate in your files is not kept.',
    texteChange:
      'The text has changed since your consent. Read it again: for your next imports to keep heart rate, give your consent again.',
    caseAccord: `I agree that ${MARQUE} keeps the heart rate of my imported runs, under the conditions above.`,
    donner: 'Give my consent',
    retraitTexte:
      'Withdrawing consent immediately erases the heart rate of all your runs. The runs themselves stay in your log.',
    retirer: 'Withdraw my consent',
  },
  commentairesSuspendus: {
    titre: 'Your suspended comments',
    nombre: { un: '{n} comment is suspended.', plusieurs: '{n} comments are suspended.' },
    texte: `The site was restarted from a backup. The backup does not say which ones you had deleted since: none is erased, but nobody else can read them, except the ${MARQUE} team if a report still targets them. Choose once for all of them.`,
    remettreTexte:
      'Once restored, they can be read again where you wrote them. A comment hidden by the team stays hidden, and anyone separated from you by a block cannot read them.',
    remettre: 'Restore all my comments',
    effacerTexte:
      'Once erased, they do not come back. The ones you wrote since then stay in place. To keep their text, download your data first, above.',
    effacer: 'Erase my suspended comments',
  },
  suppression: {
    libelle: 'Type {mot} to confirm',
    indice: 'Your account, your runs, your comments and your kudos will be erased. This action is permanent.',
    enCours: 'Deleting…',
    bouton: 'Delete my account',
  },
};

export const textesConfidentialite = textesParLangue<TextesConfidentialite>({ fr, en });
