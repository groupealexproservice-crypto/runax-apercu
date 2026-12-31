/**
 * Textes de Mon espace, première partie : menu, tableau de bord, journal, nouvelle sortie, page d'une sortie, sa
 * modification et son partage, par langue. Même type dans les deux langues : un texte oublié ne compile pas, et
 * tests/unit/langues.test.ts vérifie qu'aucun n'est vide, que les marques « {nom} » et les balises des liens
 * (« <lien> ») sont les mêmes. Les autres pages de Mon espace ont leurs textes dans lib/i18n/textes : reglages.ts
 * (profil, connexions, sécurité du compte), confidentialite.ts, mes-plans.ts, coaching.ts, moderation.ts,
 * espace-coach.ts, seances.ts et suivi.ts. Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { OrigineSortie } from '@/lib/domain/sorties';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesEspace {
  menu: {
    nom: string;
    /** Les cinq espaces. */
    aujourdhui: string;
    entrainement: string;
    activites: string;
    analyse: string;
    communaute: string;
    /** Les autres pages : leur volet, sa fermeture, et leur liste en bas de page sans JavaScript. */
    plus: string;
    fermer: string;
    autres: string;
    espaceCoach: string;
    administration: string;
    objectifs: string;
    stages: string;
    nouvelle: string;
    direct: string;
    importer: string;
    outils: string;
    recap: string;
    zones: string;
    recuperation: string;
    pilotage: string;
    suiviCoach: string;
    messages: string;
    calendrier: string;
    equipement: string;
    academie: string;
    clubs: string;
    notifications: string;
    carriere: string;
    profil: string;
    coureur: string;
    connexions: string;
    confidentialite: string;
    moderation: string;
    securite: string;
    intelligence: string;
    partenaire: string;
  };
  /** Les groupes de « Plus » (lib/navigation-membre.ts). */
  groupesPlus: { profil: string; outils: string; equipe: string; reglages: string };
  fil: { espace: string; journal: string };
  tableau: {
    metaTitre: string;
    confirmerFort: string;
    confirmerSuite: string;
    nouveauLien: string;
    masques: Formes;
    parEquipe: string;
    mesures: Formes;
    parDecision: string;
    lireDecisions: Formes;
    sorties: string;
    partagees: Formes;
    distance: string;
    derniere: string;
    aucune: string;
    ajouter: string;
    importer: string;
    plans: string;
    coaching: string;
    coach: string;
    communaute: string;
    semaine: {
      nom: string;
      /** Initiale de chaque jour, du lundi au dimanche. */
      jours: readonly string[];
      courue: string;
      libre: string;
      /** Lu par les lecteurs d'écran ; marques « {date} » et « {etat} » (l'un des deux textes précédents). */
      jour: string;
      jourActuel: string;
    };
    seance: {
      titre: string;
      /** Marque « {km} » : ce qui a été couru aujourd'hui. Sans course, une autre activité se dit sans distance. */
      dejaCourue: string;
      dejaBouge: string;
      /** Balise « <lien> » : le plan ; son titre remplace la marque « {titre} ». */
      prevue: string;
      aucune: string;
      suivi: string;
      libre: string;
      planSansDate: string;
    };
    premierParcours: {
      titre: string;
      profilAction: string;
      profilAbsent: string;
      profilEnregistre: string;
      sortieAbsente: string;
      sortieEnregistree: string;
      planFacultatif: string;
      planEnregistre: string;
      apresDeuxEtapes: string;
    };
    programme: { titre: string; texte: string };
    volume: {
      titre: string;
      sansObjectif: string;
      avecObjectif: string;
      courses: Formes;
      synthese: string;
      insuffisant: string;
      /** Journal vide. */
      vide: string;
      lien: string;
    };
    chargeTitre: string;
    contexte: string;
    semaineKm: string;
    semaineKmVide: string;
    suivi: {
      titre: string;
      profil: string;
      /** Compte neuf : rien à suivre encore. */
      vide: string;
      /** Un profil, un plan ou une course, mais aucune sortie. */
      sansSortie: string;
      volumeDeclare: string;
      disponibilites: string;
      historique: string;
      lienProfil: string;
      objectif: string;
      sansObjectif: string;
      course: string;
      prochaine: string;
      prochaineLien: string;
      sansProchaine: string;
      mois: string;
      progressionHausse: string;
      progressionBaisse: string;
      progressionStable: string;
      progressionInsuffisante: string;
      records: string;
      recordDistance: string;
      recordDuree: string;
      recordAllure: string;
      sansRecord: string;
      reperes: string;
      lienPerformance: string;
    };
    bilan: {
      titre: string;
      /** Bilan du jour déjà enregistré ; marques « {n} » (de 1 à 5) et « {duree} ». */
      fatigueNotee: string;
      qualiteNotee: string;
      dureeNotee: string;
      /** Marque « {texte} » : sommeil des 7 derniers jours. */
      resumeSommeil: string;
      reperes: string;
      lienRecuperation: string;
      sansReponse: string;
      fatigue: string;
      qualite: string;
      duree: string;
      dureeIndice: string;
      note: string;
      noteIndice: string;
      bouton: string;
      corriger: string;
    };
  };
  journal: {
    metaTitre: string;
    titre: string;
    lead: Formes;
    importer: string;
    direct: string;
    reperes: string;
    vide: string;
    partagee: string;
    privee: string;
    repetee: string;
  };
  nouvelle: { metaTitre: string; titre: string; lead: string; bouton: string };
  sortie: {
    metaTitre: string;
    distance: string;
    duree: string;
    allure: string;
    denivele: string;
    effort: string;
    charge: string;
    fcMoyenne: string;
    fcMax: string;
    cadence: string;
    bravos: string;
    commentaires: string;
    supprimerTrace: string;
    /** Marque « {liste} » : les records suivants, et les distances courues au meilleur temps. */
    record: string;
    records: { distance: string; duree: string; allure: string };
    passages: { legende: string; kilometre: string; temps: string; allure: string; aucun: string };
    tours: { legende: string; tour: string; frequence: string; cadence: string };
    /** Marques « {heure} » et « {lieu} », la ville qui donne son nom au fuseau. */
    depart: string;
    /** Balise « <lien> » : l'autre sortie ; son titre remplace la marque « {titre} ». */
    jumelle: { repete: string; repetee: string; differentes: string; distincte: string; reprendre: string };
    origines: Record<OrigineSortie, string>;
    sante: string;
    ressenti: string;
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
    aujourdhui: 'Aujourd’hui',
    entrainement: 'Plan',
    activites: 'Activités',
    analyse: 'Analyse',
    communaute: 'Communauté',
    plus: 'Plus',
    fermer: 'Fermer',
    autres: 'Autres pages de Mon espace',
    espaceCoach: 'Espace coach',
    administration: 'Administration',
    objectifs: 'Objectifs',
    stages: 'Stages',
    nouvelle: 'Nouvelle sortie',
    direct: 'Chronomètre et suivi',
    importer: 'Importer un fichier',
    outils: 'Tous les outils',
    recap: 'Récaps',
    zones: 'Zones d’entraînement',
    recuperation: 'Récupération',
    pilotage: 'Poste de pilotage',
    suiviCoach: 'Mon coaching',
    messages: 'Messages',
    calendrier: 'Calendrier',
    equipement: 'Équipement',
    academie: 'Académie',
    clubs: 'Clubs',
    notifications: 'Notifications',
    carriere: 'Carrière',
    profil: 'Mon profil',
    coureur: 'Profil de coureur',
    connexions: 'Connexions',
    confidentialite: 'Confidentialité',
    moderation: 'Modération',
    securite: 'Sécurité',
    intelligence: 'Intelligence',
    partenaire: 'Espace partenaire',
  },
  groupesPlus: { profil: 'Profil', outils: 'Outils', equipe: 'Équipe', reglages: 'Réglages' },
  fil: { espace: 'Mon espace', journal: 'Mon journal' },
  tableau: {
    metaTitre: 'Aujourd’hui',
    confirmerFort: 'Confirmez votre adresse courriel',
    confirmerSuite: 'pour partager vos sorties et commenter dans la communauté : ouvrez le lien reçu à l’inscription.',
    nouveauLien: 'Recevoir un nouveau lien',
    masques: { un: 'Un de vos contenus est masqué', plusieurs: '{n} de vos contenus sont masqués' },
    parEquipe: `par l’équipe ${MARQUE}.`,
    mesures: { un: 'Une mesure s’applique à votre profil', plusieurs: '{n} mesures s’appliquent à votre profil' },
    parDecision: `par décision de l’équipe ${MARQUE}.`,
    lireDecisions: { un: 'Lire la décision et la contester', plusieurs: 'Lire les décisions et les contester' },
    sorties: 'Sorties au journal',
    partagees: { un: '{n} partagée avec les membres', plusieurs: '{n} partagées avec les membres' },
    distance: 'Kilomètres courus',
    derniere: 'Dernière sortie',
    aucune: 'Aucune sortie pour l’instant.',
    ajouter: 'Ajouter une sortie',
    importer: 'Importer un fichier',
    plans: 'Mes plans enregistrés',
    coaching: 'Mon coaching',
    coach: 'Espace coach',
    communaute: 'La communauté ne voit que les sorties que vous partagez explicitement, avec votre accord.',
    semaine: {
      nom: 'Semaine en cours',
      jours: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
      courue: 'sortie au journal',
      libre: 'aucune sortie',
      jour: '{date} : {etat}',
      jourActuel: 'Aujourd’hui, {date} : {etat}',
    },
    seance: {
      titre: 'Séance du jour',
      dejaCourue: '{km} km de course déjà au journal aujourd’hui.',
      dejaBouge: 'Déjà au journal aujourd’hui.',
      prevue: 'Séance à répétitions prévue aujourd’hui dans le plan <lien>{titre}</lien>.',
      aucune: 'Aucune séance datée pour aujourd’hui',
      suivi: 'Les programmes de votre coach apparaissent ici dès qu’ils sont publiés.',
      libre: 'Suivez un plan gratuit, ou notez votre sortie du jour.',
      planSansDate: 'Ouvrez votre plan pour dater une séance, ou notez votre sortie du jour.',
    },
    premierParcours: {
      titre: 'Premiers pas',
      profilAction: 'Renseigner mon profil de coureur',
      profilAbsent: 'Profil de coureur : à renseigner.',
      profilEnregistre: 'Profil de coureur : enregistré.',
      sortieAbsente: 'Première sortie : à ajouter ou à importer.',
      sortieEnregistree: 'Première sortie : enregistrée au journal.',
      planFacultatif: 'Plan facultatif : aucun plan enregistré.',
      planEnregistre: 'Plan : enregistré.',
      apresDeuxEtapes: 'Votre profil et votre première sortie sont enregistrés. Un plan reste facultatif.',
    },
    programme: {
      titre: 'Programme publié',
      texte: 'Texte de {pseudo}, votre coach. Il n’est pas rattaché à une date.',
    },
    volume: {
      titre: 'Volume des 7 derniers jours',
      sansObjectif: '{minutes} min de course au journal. Aucun volume hebdomadaire n’est déclaré.',
      avecObjectif: '{minutes} min de course au journal, sur {vise} min déclarées dans votre profil de coureur.',
      courses: { un: '{n} course.', plusieurs: '{n} courses.' },
      synthese: 'Effort perçu : {n} séances notées, charge {charge}.',
      insuffisant: 'Pas assez de séances notées pour une synthèse de l’effort.',
      vide: 'Le compte démarre avec votre première sortie.',
      lien: 'Ouvrir la synthèse de l’effort',
    },
    chargeTitre: 'Charge',
    contexte: 'Repères du jour',
    semaineKm: 'Kilomètres courus par jour, cette semaine',
    semaineKmVide: 'Aucun kilomètre couru cette semaine.',
    suivi: {
      titre: 'Suivi du journal',
      profil: 'Profil : {discipline}, {niveau}.',
      vide: 'Vos totaux, vos records et votre prochaine séance s’afficheront ici.',
      sansSortie: 'Les totaux du mois et les records viendront avec votre première sortie.',
      volumeDeclare: 'Volume déclaré : {minutes} min par semaine.',
      disponibilites: 'Disponibilités : {texte}',
      historique: 'Historique déclaré : {texte}',
      lienProfil: 'Corriger le profil de coureur',
      objectif: 'Objectif principal : {objectif}',
      sansObjectif: 'Aucun objectif principal n’est déclaré.',
      course: 'Course visée le {date}, {km} km.',
      prochaine: 'Prochaine séance le {date}, dans le plan {titre}.',
      prochaineLien: 'Ouvrir le plan',
      sansProchaine: 'Aucune séance n’est datée après aujourd’hui dans vos plans enregistrés.',
      mois: '{km} km de course depuis le {date}. {minutes} min d’entraînement ce mois-ci, {n} courses.',
      progressionHausse: 'Les 7 derniers jours font {km} km, au-dessus des {precedent} km des 7 jours d’avant.',
      progressionBaisse: 'Les 7 derniers jours font {km} km, sous les {precedent} km des 7 jours d’avant.',
      progressionStable: 'Les 7 derniers jours font {km} km, proches des {precedent} km des 7 jours d’avant.',
      progressionInsuffisante: 'Pas assez d’historique pour comparer les 7 derniers jours aux 7 jours d’avant.',
      records: 'Records lus dans votre journal',
      recordDistance: 'Plus longue distance : {titre}, {km} km.',
      recordDuree: 'Plus longue durée : {titre}, {duree}.',
      recordAllure: 'Meilleure allure : {titre}, {allure}.',
      sansRecord: 'Aucun record de course pour l’instant.',
      reperes: 'Ces chiffres viennent du journal. Ils ne remplacent pas un avis médical.',
      lienPerformance: 'Ouvrir la page Performance',
    },
    bilan: {
      titre: 'Bilan de récupération',
      fatigueNotee: 'Fatigue : {n} sur 5.',
      qualiteNotee: 'Qualité du sommeil : {n} sur 5.',
      dureeNotee: 'Durée du sommeil : {duree}.',
      resumeSommeil: 'Sommeil : {texte}.',
      reperes: 'Repères indicatifs d’entraînement : ils ne remplacent pas un avis médical.',
      lienRecuperation: 'Voir vos bilans jour par jour',
      sansReponse: 'Sans réponse',
      fatigue: 'Fatigue, de 1 à 5',
      qualite: 'Qualité du sommeil, de 1 à 5',
      duree: 'Durée du sommeil',
      dureeIndice: 'Par exemple 7 h 30.',
      note: 'Note',
      noteIndice: '{max} caractères au maximum.',
      bouton: 'Enregistrer le bilan',
      corriger: 'Corriger le bilan du jour',
    },
  },
  journal: {
    metaTitre: 'Mon journal',
    titre: 'Mon journal',
    lead: {
      un: '{n} sortie. Chaque sortie reste privée jusqu’à ce que vous la partagiez.',
      plusieurs: '{n} sorties. Chaque sortie reste privée jusqu’à ce que vous la partagiez.',
    },
    importer: 'Importer un fichier FIT, GPX ou TCX',
    direct: 'Chronomètre et suivi',
    reperes: 'Repères indicatifs d’entraînement : ils ne remplacent pas un avis médical.',
    vide: 'Aucune sortie pour l’instant. Ajoutez votre première sortie ou importez le résumé d’un fichier de montre.',
    partagee: 'Partagée avec les membres',
    privee: 'Privée',
    repetee: 'Répète une autre sortie : comptée une fois',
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
    effort: 'Effort ressenti',
    charge: 'Charge (effort × minutes)',
    fcMoyenne: 'Fréquence cardiaque moyenne',
    fcMax: 'Fréquence cardiaque maximale',
    cadence: 'Cadence moyenne',
    bravos: 'Bravos reçus',
    commentaires: 'Commentaires',
    supprimerTrace: 'Supprimer le tracé',
    record: 'Record personnel, calculé sur votre journal : {liste}.',
    records: { distance: 'plus longue distance', duree: 'plus longue durée', allure: 'meilleure allure' },
    passages: {
      legende: 'Temps de passage au kilomètre. Aucune coordonnée n’est conservée.',
      kilometre: 'Kilomètre',
      temps: 'Temps',
      allure: 'Allure',
      aucun: 'Aucun temps de passage au kilomètre n’est gardé pour cette sortie.',
    },
    tours: {
      legende: 'Tours lus dans le fichier. Un tiret signale une valeur que le fichier ne donne pas.',
      tour: 'Tour',
      frequence: 'Fréquence',
      cadence: 'Cadence',
    },
    depart: 'Départ à {heure} (heure de {lieu}).',
    jumelle: {
      repete:
        'Cette sortie répète sans doute <lien>{titre}</lien>. Les deux restent au journal ; vos totaux et vos challenges ne comptent que l’autre.',
      repetee:
        '<lien>{titre}</lien> répète sans doute cette sortie. Les deux restent au journal ; vos totaux et vos challenges ne comptent que celle-ci.',
      differentes: 'Ce sont deux sorties différentes',
      distincte: 'Vous avez dit que cette sortie n’en répète pas une autre : elle compte à part.',
      reprendre: 'Revenir sur cette réponse',
    },
    origines: {
      saisie: 'Origine : saisie à la main.',
      fichier: 'Origine : fichier de montre importé.',
      direct: 'Origine : suivi en direct.',
      connecteur: 'Origine : service connecté à votre compte.',
      strava: 'Origine : Strava.',
    },
    sante:
      'La fréquence cardiaque est une donnée de santé : elle n’est visible que par vous, même si la sortie est partagée. Elle est gardée selon votre accord, que vous pouvez retirer dans <lien>Confidentialité et données</lien>.',
    ressenti: 'Ressenti',
    notes: 'Notes',
    masquee: `Cette sortie a été masquée par l’équipe ${MARQUE} et n’est plus visible des autres membres. Elle reste dans votre journal.`,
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
    aujourdhui: 'Today',
    entrainement: 'Training',
    activites: 'Activities',
    analyse: 'Insights',
    communaute: 'Community',
    plus: 'More',
    fermer: 'Close',
    autres: 'Other My space pages',
    espaceCoach: 'Coach area',
    administration: 'Administration',
    objectifs: 'Goals',
    stages: 'Training camps',
    nouvelle: 'New run',
    direct: 'Stopwatch and tracking',
    importer: 'Import a file',
    outils: 'All tools',
    recap: 'Recaps',
    zones: 'Training zones',
    recuperation: 'Recovery',
    pilotage: 'Training dashboard',
    suiviCoach: 'My coaching',
    messages: 'Messages',
    calendrier: 'Calendar',
    equipement: 'Gear',
    academie: 'Academy',
    clubs: 'Clubs',
    notifications: 'Notifications',
    carriere: 'Career',
    profil: 'My profile',
    coureur: 'Runner profile',
    connexions: 'Connections',
    confidentialite: 'Privacy',
    moderation: 'Moderation',
    securite: 'Security',
    intelligence: 'Intelligence',
    partenaire: 'Partner area',
  },
  groupesPlus: { profil: 'Profile', outils: 'Tools', equipe: 'Team', reglages: 'Settings' },
  fil: { espace: 'My space', journal: 'My log' },
  tableau: {
    metaTitre: 'Today',
    confirmerFort: 'Confirm your email address',
    confirmerSuite: 'to share your runs and comment in the community: open the link you received when you signed up.',
    nouveauLien: 'Get a new link',
    masques: { un: 'One of your items is hidden', plusieurs: '{n} of your items are hidden' },
    parEquipe: `by the ${MARQUE} team.`,
    mesures: { un: 'A measure applies to your profile', plusieurs: '{n} measures apply to your profile' },
    parDecision: `following a decision by the ${MARQUE} team.`,
    lireDecisions: { un: 'Read the decision and appeal it', plusieurs: 'Read the decisions and appeal them' },
    sorties: 'Runs in your log',
    partagees: { un: '{n} shared with members', plusieurs: '{n} shared with members' },
    distance: 'Kilometres run',
    derniere: 'Latest run',
    aucune: 'No runs yet.',
    ajouter: 'Add a run',
    importer: 'Import a file',
    plans: 'My saved plans',
    coaching: 'My coaching',
    coach: 'Coach area',
    communaute: 'The community only sees the runs you choose to share, with your consent.',
    semaine: {
      nom: 'Current week',
      jours: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
      courue: 'run in your log',
      libre: 'no run',
      jour: '{date}: {etat}',
      jourActuel: 'Today, {date}: {etat}',
    },
    seance: {
      titre: 'Session of the day',
      dejaCourue: '{km} km of running already in your log today.',
      dejaBouge: 'Already in your log today.',
      prevue: 'Interval session planned today in the plan <lien>{titre}</lien>.',
      aucune: 'No session dated for today',
      suivi: 'Your coach programs appear here as soon as they are published.',
      libre: 'Follow a free plan, or log your run of the day.',
      planSansDate: 'Open your plan to date a session, or log your run of the day.',
    },
    premierParcours: {
      titre: 'Getting started',
      profilAction: 'Set up my runner profile',
      profilAbsent: 'Runner profile: not saved yet.',
      profilEnregistre: 'Runner profile: saved.',
      sortieAbsente: 'First session: add or import it.',
      sortieEnregistree: 'First session: saved in your log.',
      planFacultatif: 'Optional plan: no plan saved.',
      planEnregistre: 'Plan: saved.',
      apresDeuxEtapes: 'Your runner profile and first session are saved. A plan is optional.',
    },
    programme: {
      titre: 'Published program',
      texte: 'Written by {pseudo}, your coach. It is not tied to a date.',
    },
    volume: {
      titre: 'Volume over the last 7 days',
      sansObjectif: '{minutes} min of running in your log. No weekly volume is declared.',
      avecObjectif: '{minutes} min of running in your log, out of {vise} min declared in your runner profile.',
      courses: { un: '{n} run.', plusieurs: '{n} runs.' },
      synthese: 'Perceived effort: {n} rated sessions, load {charge}.',
      insuffisant: 'Not enough rated sessions for an effort summary.',
      vide: 'The count starts with your first run.',
      lien: 'Open the effort summary',
    },
    chargeTitre: 'Load',
    contexte: 'Today’s markers',
    semaineKm: 'Kilometres run each day this week',
    semaineKmVide: 'No kilometres run this week.',
    suivi: {
      titre: 'Log overview',
      profil: 'Profile: {discipline}, {niveau}.',
      vide: 'Your totals, records and next session will show here.',
      sansSortie: 'Monthly totals and records will come with your first run.',
      volumeDeclare: 'Declared volume: {minutes} min per week.',
      disponibilites: 'Availability: {texte}',
      historique: 'Declared history: {texte}',
      lienProfil: 'Correct the runner profile',
      objectif: 'Main goal: {objectif}',
      sansObjectif: 'No main goal is declared.',
      course: 'Target race on {date}, {km} km.',
      prochaine: 'Next session on {date}, in the plan {titre}.',
      prochaineLien: 'Open the plan',
      sansProchaine: 'No session is dated after today in your saved plans.',
      mois: '{km} km of running since {date}. {minutes} min of training this month, {n} runs.',
      progressionHausse: 'The last 7 days total {km} km, above the {precedent} km of the 7 days before.',
      progressionBaisse: 'The last 7 days total {km} km, below the {precedent} km of the 7 days before.',
      progressionStable: 'The last 7 days total {km} km, close to the {precedent} km of the 7 days before.',
      progressionInsuffisante: 'Not enough history to compare the last 7 days with the 7 days before.',
      records: 'Records read from your log',
      recordDistance: 'Longest distance: {titre}, {km} km.',
      recordDuree: 'Longest duration: {titre}, {duree}.',
      recordAllure: 'Best pace: {titre}, {allure}.',
      sansRecord: 'No running record yet.',
      reperes: 'These figures come from the log. They do not replace medical advice.',
      lienPerformance: 'Open the Performance page',
    },
    bilan: {
      titre: 'Recovery check-in',
      fatigueNotee: 'Fatigue: {n} out of 5.',
      qualiteNotee: 'Sleep quality: {n} out of 5.',
      dureeNotee: 'Sleep duration: {duree}.',
      resumeSommeil: 'Sleep: {texte}.',
      reperes: 'Training guidance only: it does not replace medical advice.',
      lienRecuperation: 'See your check-ins day by day',
      sansReponse: 'No answer',
      fatigue: 'Fatigue, from 1 to 5',
      qualite: 'Sleep quality, from 1 to 5',
      duree: 'Sleep duration',
      dureeIndice: 'For example 7 h 30.',
      note: 'Note',
      noteIndice: 'Up to {max} characters.',
      bouton: 'Save the check-in',
      corriger: 'Correct the check-in for today',
    },
  },
  journal: {
    metaTitre: 'My log',
    titre: 'My log',
    lead: {
      un: '{n} run. Each run stays private until you share it.',
      plusieurs: '{n} runs. Each run stays private until you share it.',
    },
    importer: 'Import a FIT, GPX or TCX file',
    direct: 'Stopwatch and tracking',
    reperes: 'Training guidance only: it does not replace medical advice.',
    vide: 'No runs yet. Add your first run or import the summary of a watch file.',
    partagee: 'Shared with members',
    privee: 'Private',
    repetee: 'Repeats another run: counted once',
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
    effort: 'Perceived effort',
    charge: 'Load (effort × minutes)',
    fcMoyenne: 'Average heart rate',
    fcMax: 'Maximum heart rate',
    cadence: 'Average cadence',
    bravos: 'Kudos received',
    commentaires: 'Comments',
    supprimerTrace: 'Delete the route drawing',
    record: 'Personal best, calculated from your log: {liste}.',
    records: { distance: 'longest distance', duree: 'longest duration', allure: 'best pace' },
    passages: {
      legende: 'Split times per kilometre. No coordinates are kept.',
      kilometre: 'Kilometre',
      temps: 'Time',
      allure: 'Pace',
      aucun: 'No split times per kilometre are kept for this run.',
    },
    tours: {
      legende: 'Laps read from the file. A dash marks a value that the file does not give.',
      tour: 'Lap',
      frequence: 'Heart rate',
      cadence: 'Cadence',
    },
    depart: 'Started at {heure} ({lieu} time).',
    jumelle: {
      repete:
        'This run probably repeats <lien>{titre}</lien>. Both stay in your log; your totals and challenges only count the other one.',
      repetee:
        '<lien>{titre}</lien> probably repeats this run. Both stay in your log; your totals and challenges only count this one.',
      differentes: 'These are two different runs',
      distincte: 'You said this run does not repeat another one: it counts on its own.',
      reprendre: 'Change this answer',
    },
    origines: {
      saisie: 'Source: entered by hand.',
      fichier: 'Source: imported watch file.',
      direct: 'Source: live tracking.',
      connecteur: 'Source: service connected to your account.',
      strava: 'Source: Strava.',
    },
    sante:
      'Heart rate is health data: only you can see it, even if the run is shared. It is kept according to your consent, which you can withdraw in <lien>Privacy and data</lien>.',
    ressenti: 'How it felt',
    notes: 'Notes',
    masquee: `This run was hidden by the ${MARQUE} team and is no longer visible to other members. It stays in your log.`,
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

export const textesEspace = textesParLangue<TextesEspace>({ fr, en });
