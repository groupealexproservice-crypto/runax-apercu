/**
 * Textes de l'espace coach : la liste des athlètes et le suivi d'une personne (ses programmes), par langue. Même type
 * dans les deux langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide,
 * et que les marques « {nom} » sont les mêmes.
 *
 * Les statuts, les boutons d'un programme et les avis après une décision sont dans lib/domain/coaching.ts ; les réponses
 * des actions, dans messages/*.json (« coaching »). Un programme est montré tel que le coach l'a écrit : la plateforme
 * ne le traduit pas. « Mon coaching », la page de l'athlète, a ses textes dans coaching.ts. Traduction à relire
 * (docs/a-confirmer.md, point 7).
 */
import type { CategoriePartage } from '@/lib/domain/partages-suivi';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesEspaceCoach {
  /** Surtitre et fil d'Ariane des deux pages. */
  espace: string;
  athletes: {
    metaTitre: string;
    titre: string;
    lead: string;
    aucun: string;
    /** Liste des athlètes et recherche. */
    liste: string;
    recherche: string;
    chercher: string;
    aucunResultat: string;
    /** À la suite du statut ; marque « {n} ». */
    publies: Formes;
    ouvrir: string;
    enAttente: string;
    /** Résumé de l'athlète choisi. */
    choisir: string;
    charge: string;
    volume: string;
    sorties: string;
    /** Marque « {texte} ». */
    sommeil: string;
    rien: string;
    derniere: string;
    messages: string;
    rediger: string;
  };
  ensemble: {
    titre: string;
    /** Marques « {n} » et « {actifs} ». */
    resume: Formes;
    lead: string;
    athlete: string;
    alertes: string;
    recente: string;
    precedente: string;
    charge: string;
    derniere: string;
    course: string;
    /** Marque « {n} ». */
    activites: Formes;
    /** Marque « {date} ». */
    incomplete: string;
    avantSuivi: string;
    /** Marque « {jours} ». */
    aucuneDerniere: string;
    aucuneCourse: string;
  };
  alertes: {
    titre: string;
    explication: string;
    /** Marque « {n} ». */
    ouvertes: Formes;
    aucune: string;
    insuffisant: string;
    /** Marque « {date} », comme les deux suivantes. */
    debut: string;
    silenceDes: string;
    chargeDes: string;
    limite: string;
    valider: string;
    ajuster: string;
    ignorer: string;
    motif: string;
    choisir: string;
  };
  suivi: {
    metaTitre: string;
    /** Marque « {pseudo} ». */
    titre: string;
    lead: string;
    /** Ce que le coach lit d'avant le suivi ; marque « {liste} ». */
    avantSuivi: string;
    avantSuiviPartage: string;
    categories: Record<CategoriePartage, string>;
    nouveau: string;
    programmes: string;
    aucun: string;
    /** Programmes d'un suivi terminé avec la même personne ; marque « {n} ». */
    precedents: Formes;
    /** À la suite du statut ; marque « {date} ». */
    modifie: string;
    publie: string;
    modifier: string;
    enDirect: string;
    seancesLab: string;
    aucuneSeanceLab: string;
    /** Marques « {date} », « {km} » et « {temps} ». */
    ligneSeanceLab: string;
    testsLab: string;
    testsLabLead: string;
    aucunTestLab: string;
    /** Marques « {date} », « {protocole} », « {km} » et « {temps} ». */
    ligneTestLab: string;
    testEnAttente: string;
    testValide: string;
    validerTest: string;
    courseLab: string;
    /** Rien à lire : la course n'existe pas, ou n'est pas partagée. Le coach ne sait pas laquelle des deux. */
    aucuneCourseLab: string;
    courseLabLead: string;
  };
  avisLab: {
    titre: string;
    lead: string;
    aucun: string;
    date: string;
    texte: string;
    enregistrer: string;
    publier: string;
    brouillon: string;
    publie: string;
  };
  formulaire: { titre: string; contenu: string; indice: string; enregistrer: string; creer: string };
}

export const textesEspaceCoach = textesParLangue<TextesEspaceCoach>({
  fr: {
    espace: 'Espace coach',
    athletes: {
      metaTitre: 'Espace coach',
      titre: 'Mes athlètes',
      lead: 'La charge, le volume et les bilans que vos athlètes ont saisis, et vos programmes. La fréquence cardiaque n’est pas montrée ; un tracé est un dessin sans coordonnées.',
      aucun: `Aucun athlète rattaché pour l’instant. L’équipe ${MARQUE} rattache les athlètes à chaque coach.`,
      liste: 'Athlètes',
      recherche: 'Pseudo de l’athlète',
      chercher: 'Rechercher',
      aucunResultat: 'Aucun athlète ne correspond à cette recherche.',
      publies: { un: '{n} programme publié', plusieurs: '{n} programmes publiés' },
      ouvrir: 'Ouvrir le suivi',
      enAttente: 'En attente de l’accord de l’athlète : vous pourrez rédiger un programme après son accord.',
      choisir: 'Aucun suivi actif à montrer ici.',
      charge: 'Charge des 7 derniers jours',
      volume: 'Volume des 7 derniers jours',
      sorties: 'Sorties au journal',
      sommeil: 'Sommeil : {texte}.',
      rien: 'Aucune sortie',
      derniere: 'Dernière sortie',
      messages: 'Ouvrir les messages',
      rediger: 'Rédiger un programme',
    },
    ensemble: {
      titre: 'Vue d’ensemble',
      resume: {
        un: '{n} athlète suivi, dont {actifs} avec une activité au journal ces sept derniers jours.',
        plusieurs: '{n} athlètes suivis, dont {actifs} avec une activité au journal ces sept derniers jours.',
      },
      lead: 'Les alertes à examiner viennent d’abord, puis l’ordre alphabétique. Ces totaux ne classent personne et ne disent rien de la forme d’une personne.',
      athlete: 'Athlète',
      alertes: 'Alertes à examiner',
      recente: '7 derniers jours',
      precedente: '7 jours d’avant',
      charge: 'Charge, 7 jours',
      derniere: 'Dernière activité',
      course: 'Course visée',
      activites: { un: '{n} activité', plusieurs: '{n} activités' },
      incomplete: 'Depuis le {date} seulement',
      avantSuivi: 'Avant votre suivi',
      aucuneDerniere: 'Aucune en {jours} jours',
      aucuneCourse: 'Aucune à lire',
    },
    alertes: {
      titre: 'Alertes à examiner',
      explication:
        '« Valider » envoie à l’athlète un message qui cite l’alerte. « Ajuster » ouvre un message à écrire vous-même. « Ignorer » demande un motif. Aucune de ces décisions ne change un programme, et une alerte n’est pas un diagnostic.',
      ouvertes: { un: '{n} alerte à examiner', plusieurs: '{n} alertes à examiner' },
      aucune: 'Aucune alerte à examiner',
      insuffisant: 'Données insuffisantes.',
      debut: 'Ce suivi a commencé le {date}. Il faut plus de jours pour certains signaux :',
      silenceDes: 'L’absence de séance se lit à partir du {date}.',
      chargeDes: 'La hausse de charge se lit à partir du {date}, si l’effort ressenti est noté.',
      limite:
        'Les alertes lisent seulement ce que l’athlète a saisi pendant ce suivi. Ne pas en voir ne veut pas dire qu’il n’y a aucun risque.',
      valider: 'Valider',
      ajuster: 'Ajuster',
      ignorer: 'Ignorer',
      motif: 'Motif pour ignorer',
      choisir: 'Choisir un motif',
    },
    suivi: {
      metaTitre: 'Suivi athlète',
      titre: 'Suivi de {pseudo}',
      lead: 'Rédigez un programme, puis publiez-le quand il est prêt. L’athlète ne le voit qu’une fois publié, tant que le suivi est actif.',
      avantSuivi:
        'Vous lisez ce qui date de ce suivi. L’athlète n’a rien partagé d’avant : une absence ici ne veut pas dire que la donnée n’existe pas.',
      avantSuiviPartage:
        'L’athlète vous montre aussi, d’avant ce suivi : {liste}. Ce choix peut être retiré à tout moment.',
      categories: {
        journal: 'ses sorties',
        plans: 'ses plans',
        tests: 'ses tests',
        objectif: 'sa course visée',
        sommeil: 'la durée de son sommeil',
      },
      nouveau: 'Nouveau programme',
      programmes: 'Programmes',
      aucun: 'Aucun programme pour l’instant.',
      precedents: {
        un: '{n} programme d’un suivi précédent reste dans votre export. Il ne se modifie plus et ne se publie plus.',
        plusieurs:
          '{n} programmes d’un suivi précédent restent dans votre export. Ils ne se modifient plus et ne se publient plus.',
      },
      modifie: 'modifié le {date}',
      publie: 'dernière publication le {date}',
      modifier: 'Modifier ce programme',
      enDirect: 'Un programme publié se modifie en direct : l’athlète voit tout de suite la nouvelle version.',
      seancesLab: 'Séances partagées pour le laboratoire',
      aucuneSeanceLab: 'Aucune séance partagée pour l’instant.',
      ligneSeanceLab: '{date} · {km} km · {temps}',
      testsLab: 'Tests saisis par l’athlète',
      testsLabLead:
        'Un test n’entre dans les lectures qu’après votre validation. Ce n’est pas un avis médical, et l’athlète ne peut pas se valider lui-même.',
      aucunTestLab: 'Aucun test à lire ici : l’athlète n’en a pas saisi, ou ne les partage pas avec vous.',
      ligneTestLab: '{date} · {protocole} · {km} km · {temps}',
      testEnAttente: 'En attente de validation',
      testValide: 'Validé',
      validerTest: 'Valider ce test',
      courseLab: 'Course visée par l’athlète',
      aucuneCourseLab: 'Aucune course visée à lire ici : l’athlète n’en a pas noté, ou ne la partage pas avec vous.',
      courseLabLead:
        'Une seule course se lit ici : celle que suit le laboratoire de performance. Les autres objectifs, s’il y en a, restent à l’athlète. Les passages affichés sont une estimation à allure constante, pas un chrono promis.',
    },
    avisLab: {
      titre: 'Avis du laboratoire',
      lead: 'L’athlète ne voit l’avis qu’après publication. Un brouillon n’est lu que par vous. Ce n’est pas un avis médical.',
      aucun: 'Aucun avis du laboratoire pour l’instant.',
      date: 'Date de l’avis',
      texte: 'Avis',
      enregistrer: 'Enregistrer le brouillon',
      publier: 'Publier l’avis',
      brouillon: 'Brouillon',
      publie: 'Publié',
    },
    formulaire: {
      titre: 'Titre du programme',
      contenu: 'Contenu',
      indice: 'Texte libre : séances, consignes, durées. Il ne remplace pas un avis médical.',
      enregistrer: 'Enregistrer les modifications',
      creer: 'Créer le brouillon',
    },
  },
  en: {
    espace: 'Coach area',
    athletes: {
      metaTitre: 'Coach area',
      titre: 'My athletes',
      lead: 'The load, volume and check-ins your athletes have entered, and your programs. Heart rate is not shown; a route is a drawing without coordinates.',
      aucun: `No athletes assigned yet. The ${MARQUE} team assigns athletes to each coach.`,
      liste: 'Athletes',
      recherche: 'Athlete username',
      chercher: 'Search',
      aucunResultat: 'No athlete matches this search.',
      publies: { un: '{n} published program', plusieurs: '{n} published programs' },
      ouvrir: 'Open the coaching page',
      enAttente: 'Waiting for the athlete to accept: you can write a program after that.',
      choisir: 'No active coaching to show here.',
      charge: 'Load over the last 7 days',
      volume: 'Volume over the last 7 days',
      sorties: 'Runs in the log',
      sommeil: 'Sleep: {texte}.',
      rien: 'No run',
      derniere: 'Latest run',
      messages: 'Open messages',
      rediger: 'Write a program',
    },
    ensemble: {
      titre: 'Overview',
      resume: {
        un: '{n} athlete followed, {actifs} with an activity in the log over the last seven days.',
        plusieurs: '{n} athletes followed, {actifs} with an activity in the log over the last seven days.',
      },
      lead: 'Alerts to review come first, then alphabetical order. These totals rank nobody and say nothing about a person’s fitness.',
      athlete: 'Athlete',
      alertes: 'Alerts to review',
      recente: 'Last 7 days',
      precedente: '7 days before',
      charge: 'Load, 7 days',
      derniere: 'Latest activity',
      course: 'Target race',
      activites: { un: '{n} activity', plusieurs: '{n} activities' },
      incomplete: 'Since {date} only',
      avantSuivi: 'Before you followed them',
      aucuneDerniere: 'None in {jours} days',
      aucuneCourse: 'None to read',
    },
    alertes: {
      titre: 'Alerts to review',
      explication:
        '“Confirm” sends the athlete a message that quotes the alert. “Adjust” opens a message for you to write. “Ignore” asks for a reason. None of these decisions changes a program, and an alert is not a diagnosis.',
      ouvertes: { un: '{n} alert to review', plusieurs: '{n} alerts to review' },
      aucune: 'No alerts to review',
      insuffisant: 'Not enough data.',
      debut: 'This coaching started on {date}. These signals need more days:',
      silenceDes: 'A gap in training can be read from {date}.',
      chargeDes: 'A rise in load can be read from {date}, if perceived effort is logged.',
      limite:
        'Alerts only read what the athlete logged during this coaching. Seeing none does not mean there is no risk.',
      valider: 'Confirm',
      ajuster: 'Adjust',
      ignorer: 'Ignore',
      motif: 'Reason for ignoring',
      choisir: 'Choose a reason',
    },
    suivi: {
      metaTitre: 'Athlete coaching',
      titre: 'Coaching for {pseudo}',
      lead: 'Write a program, then publish it when it is ready. The athlete sees it only once it is published, while the coaching is active.',
      avantSuivi:
        'You see what dates from this follow-up. The athlete has shared nothing from before: a gap here does not mean the data does not exist.',
      avantSuiviPartage:
        'The athlete also shows you, from before this follow-up: {liste}. This choice can be withdrawn at any time.',
      categories: {
        journal: 'their runs',
        plans: 'their plans',
        tests: 'their tests',
        objectif: 'their target race',
        sommeil: 'their sleep duration',
      },
      nouveau: 'New program',
      programmes: 'Programs',
      aucun: 'No programs yet.',
      precedents: {
        un: '{n} program from earlier coaching stays in your export. It can no longer be edited or published.',
        plusieurs: '{n} programs from earlier coaching stay in your export. They can no longer be edited or published.',
      },
      modifie: 'edited on {date}',
      publie: 'last published on {date}',
      modifier: 'Edit this program',
      enDirect: 'A published program is edited live: the athlete sees the new version right away.',
      seancesLab: 'Sessions shared for the lab',
      aucuneSeanceLab: 'No shared session yet.',
      ligneSeanceLab: '{date} · {km} km · {temps}',
      testsLab: 'Tests entered by the athlete',
      testsLabLead:
        'A test enters the readings only after you validate it. This is not medical advice, and the athlete cannot validate their own test.',
      aucunTestLab: 'No test to read here: the athlete has not entered any, or does not share them with you.',
      ligneTestLab: '{date} · {protocole} · {km} km · {temps}',
      testEnAttente: 'Waiting for validation',
      testValide: 'Validated',
      validerTest: 'Validate this test',
      courseLab: 'Race targeted by the athlete',
      aucuneCourseLab: 'No target race to read here: the athlete has not entered one, or does not share it with you.',
      courseLabLead:
        'Only one race can be read here: the one the performance lab follows. Any other goals stay with the athlete. The splits shown are a constant-pace estimate, not a promised time.',
    },
    avisLab: {
      titre: 'Lab note',
      lead: 'The athlete sees the note only after it is published. A draft stays with you. This is not medical advice.',
      aucun: 'No lab note yet.',
      date: 'Note date',
      texte: 'Note',
      enregistrer: 'Save the draft',
      publier: 'Publish the note',
      brouillon: 'Draft',
      publie: 'Published',
    },
    formulaire: {
      titre: 'Program title',
      contenu: 'Content',
      indice: 'Free text: sessions, instructions, durations. It does not replace medical advice.',
      enregistrer: 'Save changes',
      creer: 'Create the draft',
    },
  },
});
