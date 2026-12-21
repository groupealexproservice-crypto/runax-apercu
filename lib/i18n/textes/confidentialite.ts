/**
 * Textes de Mon espace, troisième partie : confidentialité et données (page, accord « sante » et suppression du
 * compte), par langue. Même type dans les deux langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts
 * vérifie qu'aucun n'est vide, que les marques « {nom} » sont les mêmes et que le français reprend mot pour mot les
 * textes d'avant la traduction. Le titre et le texte de l'accord lui-même sont versionnés à part
 * (lib/domain/consentements.ts), comme le mot à écrire pour supprimer le compte (lib/domain/comptes.ts) ; les réponses
 * des actions sont dans messages/*.json (« consents », « account »). Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { Locale } from '@/lib/i18n/locales';
import type { Formes } from '@/lib/i18n/remplir';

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
    historiqueTitre: string;
    historiqueAucun: string;
    historiqueLegende: string;
    colonneAccord: string;
    colonneVersion: string;
    colonneDonne: string;
    colonneRetire: string;
    enCours: string;
    visibiliteTitre: string;
    /** Ce que voient les autres membres : quatre points, dans le même ordre. */
    visibilite: readonly [string, string, string, string];
    suppressionTitre: string;
    suppressionTexte: string;
    politique: string;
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
    santeTexte:
      'Les fichiers de montre contiennent souvent la fréquence cardiaque. RUNAX ne la garde qu’avec votre accord exprès, et elle n’est visible que par vous.',
    historiqueTitre: 'Historique de mes accords',
    historiqueAucun: 'Aucun accord particulier pour l’instant.',
    historiqueLegende: 'Accords donnés, avec la version du texte lu (dates à l’heure de Montréal)',
    colonneAccord: 'Accord',
    colonneVersion: 'Version',
    colonneDonne: 'Donné le',
    colonneRetire: 'Retiré le',
    enCours: 'En cours',
    visibiliteTitre: 'Ce que voient les autres membres',
    visibilite: [
      'Vos sorties : seulement celles que vous partagez, avec leur titre, leurs chiffres et leurs notes.',
      'Votre profil : seulement s’il est public.',
      'Aucune position GPS : les traces ne sont jamais conservées, seulement le résumé de la sortie.',
      'Aucune donnée de santé : la fréquence cardiaque n’est jamais montrée aux membres ni aux coachs.',
    ],
    suppressionTitre: 'Supprimer mon compte',
    suppressionTexte:
      'La suppression efface votre compte, vos sorties, vos commentaires, vos bravos, vos blocages et l’historique de vos accords. Les signalements que vous avez envoyés sont retirés. Elle est définitive.',
    politique: 'Lire la politique de confidentialité',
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
    caseAccord: 'J’accepte que RUNAX garde la fréquence cardiaque de mes sorties importées, aux conditions ci-dessus.',
    donner: 'Donner mon accord',
    retraitTexte:
      'Retirer l’accord efface tout de suite la fréquence cardiaque de toutes vos sorties. Les sorties elles-mêmes restent dans votre journal.',
    retirer: 'Retirer mon accord',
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
    santeTexte:
      'Watch files often contain heart rate. RUNAX keeps it only with your express consent, and it is visible only to you.',
    historiqueTitre: 'History of my consents',
    historiqueAucun: 'No specific consent yet.',
    historiqueLegende: 'Consents given, with the version of the text read (dates in Montréal time)',
    colonneAccord: 'Consent',
    colonneVersion: 'Version',
    colonneDonne: 'Given on',
    colonneRetire: 'Withdrawn on',
    enCours: 'Active',
    visibiliteTitre: 'What other members see',
    visibilite: [
      'Your runs: only those you share, with their title, figures and notes.',
      'Your profile: only if it is public.',
      'No GPS position: traces are never kept, only the summary of the run.',
      'No health data: heart rate is never shown to members or coaches.',
    ],
    suppressionTitre: 'Delete my account',
    suppressionTexte:
      'Deletion erases your account, your runs, your comments, your kudos, your blocks and the history of your consents. The reports you sent are removed. It is permanent.',
    politique: 'Read the privacy policy',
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
    caseAccord: 'I agree that RUNAX keeps the heart rate of my imported runs, under the conditions above.',
    donner: 'Give my consent',
    retraitTexte:
      'Withdrawing consent immediately erases the heart rate of all your runs. The runs themselves stay in your log.',
    retirer: 'Withdraw my consent',
  },
  suppression: {
    libelle: 'Type {mot} to confirm',
    indice: 'Your account, your runs, your comments and your kudos will be erased. This action is permanent.',
    enCours: 'Deleting…',
    bouton: 'Delete my account',
  },
};

export const textesConfidentialite: Record<Locale, TextesConfidentialite> = { fr, en };
