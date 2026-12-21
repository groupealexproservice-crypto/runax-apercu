/**
 * Textes de Mon espace, première partie : menu, tableau de bord, journal, nouvelle sortie, page d'une sortie, sa
 * modification et son partage, par langue. Même type dans les deux langues : un texte oublié ne compile pas, et
 * tests/unit/langues.test.ts vérifie qu'aucun n'est vide, que les marques « {nom} » et les balises des liens
 * (« <lien> ») sont les mêmes. Le français reprend mot pour mot les textes d'avant la traduction. Les autres pages de Mon
 * espace ont leurs textes dans lib/i18n/textes : reglages.ts (profil, connexions, sécurité du compte),
 * confidentialite.ts, mes-plans.ts et coaching.ts. La modération et l'espace coach ne sont pas encore traduits : leurs
 * liens mènent à la page française, signalés « FR ». Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { Locale } from '@/lib/i18n/locales';
import type { Formes } from '@/lib/i18n/remplir';

interface TextesEspace {
  menu: {
    nom: string;
    tableau: string;
    journal: string;
    nouvelle: string;
    profil: string;
    connexions: string;
    confidentialite: string;
    moderation: string;
    securite: string;
    communaute: string;
  };
  fil: { espace: string; journal: string };
  tableau: {
    metaTitre: string;
    kicker: string;
    titre: string;
    lead: string;
    confirmerFort: string;
    confirmerSuite: string;
    nouveauLien: string;
    masques: Formes;
    parEquipe: string;
    mesures: Formes;
    parDecision: string;
    lireDecisions: Formes;
    sorties: string;
    partagees: string;
    distance: string;
    derniere: string;
    aucune: string;
    ajouter: string;
    importer: string;
    plans: string;
    coaching: string;
    coach: string;
    communaute: string;
  };
  journal: {
    metaTitre: string;
    titre: string;
    lead: Formes;
    importer: string;
    vide: string;
    partagee: string;
    privee: string;
  };
  nouvelle: { metaTitre: string; titre: string; lead: string; bouton: string };
  sortie: {
    metaTitre: string;
    distance: string;
    duree: string;
    allure: string;
    denivele: string;
    fcMoyenne: string;
    fcMax: string;
    bravos: string;
    commentaires: string;
    origineFichier: string;
    origineSaisie: string;
    sante: string;
    notes: string;
    masquee: string;
    lireDecision: string;
    partage: string;
    partageeDepuis: string;
    privee: string;
    voirCommunaute: string;
    gestion: string;
    modifier: string;
    supprimer: string;
    supprimerIndice: string;
    supprimerBouton: string;
  };
  modifier: { metaTitre: string; titre: string; lead: string; fil: string; bouton: string };
  partage: {
    legende: string;
    prive: string;
    membres: string;
    consentement: string;
    impossible: string;
    bouton: string;
  };
}

const fr: TextesEspace = {
  menu: {
    nom: 'Mon espace',
    tableau: 'Tableau de bord',
    journal: 'Mon journal',
    nouvelle: 'Nouvelle sortie',
    profil: 'Mon profil',
    connexions: 'Connexions',
    confidentialite: 'Confidentialité',
    moderation: 'Modération',
    securite: 'Sécurité',
    communaute: 'Communauté',
  },
  fil: { espace: 'Mon espace', journal: 'Mon journal' },
  tableau: {
    metaTitre: 'Mon espace',
    kicker: 'Mon espace',
    titre: 'Bonjour, {pseudo}',
    lead: 'Votre journal, votre profil et vos réglages de confidentialité.',
    confirmerFort: 'Confirmez votre adresse courriel',
    confirmerSuite: 'pour partager vos sorties et commenter dans la communauté : ouvrez le lien reçu à l’inscription.',
    nouveauLien: 'Recevoir un nouveau lien',
    masques: { un: 'Un de vos contenus est masqué', plusieurs: '{n} de vos contenus sont masqués' },
    parEquipe: 'par l’équipe RUNAX.',
    mesures: { un: 'Une mesure s’applique à votre profil', plusieurs: '{n} mesures s’appliquent à votre profil' },
    parDecision: 'par décision de l’équipe RUNAX.',
    lireDecisions: { un: 'Lire la décision et la contester', plusieurs: 'Lire les décisions et les contester' },
    sorties: 'Sorties au journal',
    partagees: '{n} partagée(s) avec les membres',
    distance: 'Distance totale',
    derniere: 'Dernière sortie',
    aucune: 'Aucune sortie pour l’instant.',
    ajouter: 'Ajouter une sortie',
    importer: 'Importer un fichier',
    plans: 'Mes plans enregistrés',
    coaching: 'Mon coaching',
    coach: 'Espace coach',
    communaute: 'La communauté ne voit que les sorties que vous partagez explicitement, avec votre accord.',
  },
  journal: {
    metaTitre: 'Mon journal',
    titre: 'Mon journal',
    lead: {
      un: '{n} sortie. Chaque sortie reste privée jusqu’à ce que vous la partagiez.',
      plusieurs: '{n} sorties. Chaque sortie reste privée jusqu’à ce que vous la partagiez.',
    },
    importer: 'Importer un fichier FIT, GPX ou TCX',
    vide: 'Aucune sortie pour l’instant. Ajoutez votre première sortie ou importez le résumé d’un fichier de montre.',
    partagee: 'Partagée avec les membres',
    privee: 'Privée',
  },
  nouvelle: {
    metaTitre: 'Nouvelle sortie',
    titre: 'Nouvelle sortie',
    lead: 'Saisissez les chiffres de votre sortie. Elle reste privée jusqu’à ce que vous la partagiez.',
    bouton: 'Enregistrer la sortie',
  },
  sortie: {
    metaTitre: 'Détail de la sortie',
    distance: 'Distance',
    duree: 'Durée',
    allure: 'Allure moyenne',
    denivele: 'Dénivelé positif',
    fcMoyenne: 'Fréquence cardiaque moyenne',
    fcMax: 'Fréquence cardiaque maximale',
    bravos: 'Bravos reçus',
    commentaires: 'Commentaires',
    origineFichier: 'Origine : fichier de montre importé.',
    origineSaisie: 'Origine : saisie à la main.',
    sante:
      'La fréquence cardiaque est une donnée de santé : elle n’est visible que par vous, même si la sortie est partagée. Elle est gardée selon votre accord, que vous pouvez retirer dans <lien>Confidentialité et données</lien>.',
    notes: 'Notes',
    masquee:
      'Cette sortie a été masquée par l’équipe RUNAX et n’est plus visible des autres membres. Elle reste dans votre journal.',
    lireDecision: 'Lire la décision et la contester',
    partage: 'Partage avec la communauté',
    partageeDepuis: 'Partagée avec les membres connectés depuis le {date}.',
    privee: 'Privée : seulement dans votre journal.',
    voirCommunaute: 'Voir la sortie dans la communauté',
    gestion: 'Modifier ou supprimer',
    modifier: 'Modifier la sortie',
    supprimer: 'Supprimer la sortie',
    supprimerIndice: 'Cette action efface la sortie, ses bravos et ses commentaires. Elle est définitive.',
    supprimerBouton: 'Supprimer définitivement',
  },
  modifier: {
    metaTitre: 'Modifier la sortie',
    titre: 'Modifier la sortie',
    lead: 'Corrigez les chiffres ou le titre. Le partage ne change pas.',
    fil: 'Modifier',
    bouton: 'Enregistrer les modifications',
  },
  partage: {
    legende: 'Visibilité de la sortie',
    prive: 'Privée : seulement dans mon journal',
    membres: 'Partagée avec les membres connectés',
    consentement:
      'Je comprends que le titre, la distance, la durée, le dénivelé et les notes de cette sortie seront visibles des membres connectés. Je peux la retirer à tout moment.',
    impossible: 'Cette sortie ne peut pas être partagée avec les membres.',
    bouton: 'Enregistrer la visibilité',
  },
};

const en: TextesEspace = {
  menu: {
    nom: 'My space',
    tableau: 'Dashboard',
    journal: 'My log',
    nouvelle: 'New run',
    profil: 'My profile',
    connexions: 'Connections',
    confidentialite: 'Privacy',
    moderation: 'Moderation',
    securite: 'Security',
    communaute: 'Community',
  },
  fil: { espace: 'My space', journal: 'My log' },
  tableau: {
    metaTitre: 'My space',
    kicker: 'My space',
    titre: 'Hello, {pseudo}',
    lead: 'Your log, your profile and your privacy settings.',
    confirmerFort: 'Confirm your email address',
    confirmerSuite: 'to share your runs and comment in the community: open the link you received when you signed up.',
    nouveauLien: 'Get a new link',
    masques: { un: 'One of your items is hidden', plusieurs: '{n} of your items are hidden' },
    parEquipe: 'by the RUNAX team.',
    mesures: { un: 'A measure applies to your profile', plusieurs: '{n} measures apply to your profile' },
    parDecision: 'following a decision by the RUNAX team.',
    lireDecisions: { un: 'Read the decision and appeal it', plusieurs: 'Read the decisions and appeal them' },
    sorties: 'Runs in your log',
    partagees: '{n} shared with members',
    distance: 'Total distance',
    derniere: 'Latest run',
    aucune: 'No runs yet.',
    ajouter: 'Add a run',
    importer: 'Import a file',
    plans: 'My saved plans',
    coaching: 'My coaching',
    coach: 'Coach area',
    communaute: 'The community only sees the runs you choose to share, with your consent.',
  },
  journal: {
    metaTitre: 'My log',
    titre: 'My log',
    lead: {
      un: '{n} run. Each run stays private until you share it.',
      plusieurs: '{n} runs. Each run stays private until you share it.',
    },
    importer: 'Import a FIT, GPX or TCX file',
    vide: 'No runs yet. Add your first run or import the summary of a watch file.',
    partagee: 'Shared with members',
    privee: 'Private',
  },
  nouvelle: {
    metaTitre: 'New run',
    titre: 'New run',
    lead: 'Enter the numbers from your run. It stays private until you share it.',
    bouton: 'Save the run',
  },
  sortie: {
    metaTitre: 'Run details',
    distance: 'Distance',
    duree: 'Duration',
    allure: 'Average pace',
    denivele: 'Elevation gain',
    fcMoyenne: 'Average heart rate',
    fcMax: 'Maximum heart rate',
    bravos: 'Kudos received',
    commentaires: 'Comments',
    origineFichier: 'Source: imported watch file.',
    origineSaisie: 'Source: entered by hand.',
    sante:
      'Heart rate is health data: only you can see it, even if the run is shared. It is kept according to your consent, which you can withdraw in <lien>Privacy and data</lien>.',
    notes: 'Notes',
    masquee: 'This run was hidden by the RUNAX team and is no longer visible to other members. It stays in your log.',
    lireDecision: 'Read the decision and appeal it',
    partage: 'Sharing with the community',
    partageeDepuis: 'Shared with signed-in members since {date}.',
    privee: 'Private: only in your log.',
    voirCommunaute: 'View the run in the community',
    gestion: 'Edit or delete',
    modifier: 'Edit the run',
    supprimer: 'Delete the run',
    supprimerIndice: 'This deletes the run, its kudos and its comments. It cannot be undone.',
    supprimerBouton: 'Delete permanently',
  },
  modifier: {
    metaTitre: 'Edit the run',
    titre: 'Edit the run',
    lead: 'Correct the numbers or the title. Sharing does not change.',
    fil: 'Edit',
    bouton: 'Save changes',
  },
  partage: {
    legende: 'Run visibility',
    prive: 'Private: only in my log',
    membres: 'Shared with signed-in members',
    consentement:
      'I understand that the title, distance, duration, elevation gain and notes of this run will be visible to signed-in members. I can remove it at any time.',
    impossible: 'This run cannot be shared with members.',
    bouton: 'Save visibility',
  },
};

export const textesEspace: Record<Locale, TextesEspace> = { fr, en };
