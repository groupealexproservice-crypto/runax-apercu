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
  alertes: {
    titre: string;
    explication: string;
    /** Marque « {n} ». */
    ouvertes: Formes;
    aucune: string;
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
    nouveau: string;
    programmes: string;
    aucun: string;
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
    aucuneCourseLab: string;
    courseLabLead: string;
    profilLab: string;
    aucunProfilLab: string;
    profilLabLead: string;
    mesuresLab: string;
    aucuneMesureLab: string;
    mesuresLabLead: string;
    /** Marques « {date} », « {type} », « {valeur} » et « {unite} ». */
    ligneMesureLab: string;
    prevusJourLab: string;
    aucunPrevuJourLab: string;
    prevusJourLabLead: string;
    /** Marques « {temps} » et « {km} ». */
    lignePrevuJourLab: string;
    lignePrevuJourLabSansKm: string;
    coursesJour: string;
    aucuneCourseJour: string;
    coursesJourLead: string;
    /** Marques « {titre} », « {km} » et « {temps} ». */
    ligneCourseJour: string;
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
    alertes: {
      titre: 'Alertes à examiner',
      explication:
        '« Valider » envoie à l’athlète un message qui cite l’alerte. « Ajuster » ouvre un message à écrire vous-même. « Ignorer » demande un motif. Aucune de ces décisions ne change un programme, et une alerte n’est pas un diagnostic.',
      ouvertes: { un: '{n} alerte à examiner', plusieurs: '{n} alertes à examiner' },
      aucune: 'Aucune alerte à examiner',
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
      nouveau: 'Nouveau programme',
      programmes: 'Programmes',
      aucun: 'Aucun programme pour l’instant.',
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
      aucunTestLab: 'Aucun test saisi pour l’instant.',
      ligneTestLab: '{date} · {protocole} · {km} km · {temps}',
      testEnAttente: 'En attente de validation',
      testValide: 'Validé',
      validerTest: 'Valider ce test',
      courseLab: 'Course visée par l’athlète',
      aucuneCourseLab: 'Aucune course visée enregistrée.',
      courseLabLead: 'Les passages affichés sont une estimation à allure constante, pas un chrono promis.',
      profilLab: 'Profil du laboratoire',
      aucunProfilLab: 'Aucun profil de laboratoire enregistré.',
      profilLabLead: 'Discipline et objectif saisis par l’athlète. Lecture seulement.',
      mesuresLab: 'Mesures du laboratoire',
      aucuneMesureLab: 'Aucune mesure enregistrée.',
      mesuresLabLead: 'Mesures saisies par l’athlète. Lecture seulement. Ce n’est pas un avis médical.',
      ligneMesureLab: '{date} · {type} · {valeur} {unite}',
      prevusJourLab: 'Séances prévues aujourd’hui',
      aucunPrevuJourLab: 'Aucune séance prévue pour aujourd’hui.',
      prevusJourLabLead:
        'Séances prévues saisies par l’athlète. Lecture seulement. Elles restent distinctes du journal.',
      lignePrevuJourLab: 'Prévu {temps} · {km} km',
      lignePrevuJourLabSansKm: 'Prévu {temps}',
      coursesJour: 'Courses réalisées aujourd’hui',
      aucuneCourseJour: 'Aucune course réalisée aujourd’hui.',
      coursesJourLead:
        'Courses du journal que vous pouvez lire. Lecture seulement. Une sortie Strava n’est jamais montrée.',
      ligneCourseJour: '{titre} · {km} km · {temps}',
    },
    avisLab: {
      titre: 'Avis du laboratoire',
      lead: 'L’athlète ne voit l’avis qu’après publication. Un brouillon reste entre vous. Ce n’est pas un avis médical.',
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
    alertes: {
      titre: 'Alerts to review',
      explication:
        '“Confirm” sends the athlete a message that quotes the alert. “Adjust” opens a message for you to write. “Ignore” asks for a reason. None of these decisions changes a program, and an alert is not a diagnosis.',
      ouvertes: { un: '{n} alert to review', plusieurs: '{n} alerts to review' },
      aucune: 'No alerts to review',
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
      nouveau: 'New program',
      programmes: 'Programs',
      aucun: 'No programs yet.',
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
      aucunTestLab: 'No test entered yet.',
      ligneTestLab: '{date} · {protocole} · {km} km · {temps}',
      testEnAttente: 'Waiting for validation',
      testValide: 'Validated',
      validerTest: 'Validate this test',
      courseLab: 'Race targeted by the athlete',
      aucuneCourseLab: 'No target race saved.',
      courseLabLead: 'The splits shown are a constant-pace estimate, not a promised time.',
      profilLab: 'Lab profile',
      aucunProfilLab: 'No lab profile saved.',
      profilLabLead: 'Discipline and goal entered by the athlete. Read only.',
      mesuresLab: 'Lab measurements',
      aucuneMesureLab: 'No measurement saved.',
      mesuresLabLead: 'Measurements entered by the athlete. Read only. This is not medical advice.',
      ligneMesureLab: 'On {date}: {type}, {valeur} {unite}',
      prevusJourLab: 'Sessions planned today',
      aucunPrevuJourLab: 'No session planned for today.',
      prevusJourLabLead: 'Planned sessions entered by the athlete. Read only. They stay separate from the log.',
      lignePrevuJourLab: 'Planned {temps} · {km} km',
      lignePrevuJourLabSansKm: 'Planned {temps}',
      coursesJour: 'Runs completed today',
      aucuneCourseJour: 'No run completed today.',
      coursesJourLead: 'Runs from the log that you may read. Read only. A Strava run is never shown.',
      ligneCourseJour: '{titre} · {km} km · {temps}',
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
