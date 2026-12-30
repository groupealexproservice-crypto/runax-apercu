/**
 * Textes de l'Académie et du profil de coureur de Mon espace (#141), par langue. Même type dans les deux langues ;
 * tests/unit/langues.test.ts vérifie la même forme et les mêmes marques. Les modules sont traduits dans
 * lib/domain/academie.ts (moduleDansLaLangue), les disciplines et niveaux dans lib/domain/onboarding.ts, les réponses
 * des formulaires dans messages/*.json (« academy », « runnerProfile »). Le profil reste privé : le coach ne le voit
 * pas. Traduction à relire (docs/a-confirmer.md, point 7).
 */
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesCoureur {
  academie: {
    metaTitre: string;
    kicker: string;
    titre: string;
    lead: string;
    fil: string;
    /** Marques « {discipline} », « {niveau} », « {lus} » et « {total} ». */
    profil: string;
    sansProfil: string;
    remplirProfil: string;
    /** Balise « <lien> » : la bibliothèque des cours. */
    bibliotheque: string;
    termine: string;
    marquerLu: string;
    enregistrement: string;
    manque: { profil: string; rpe: string };
    liens: { profil: string; rpe: string };
  };
  profil: {
    metaTitre: string;
    kicker: string;
    titre: string;
    lead: string;
    fil: string;
    discipline: string;
    niveau: string;
    objectif: string;
    objectifIndice: string;
    volume: string;
    volumeIndice: string;
    disponibilites: string;
    historique: string;
    historiqueIndice: string;
    enregistrer: string;
    enregistrement: string;
  };
}

export const textesCoureur = textesParLangue<TextesCoureur>({
  fr: {
    academie: {
      metaTitre: 'Académie',
      kicker: 'Académie',
      titre: 'Modules de méthode',
      lead: 'Chaque module décrit une façon de lire votre journal. Le marquer comme lu enregistre votre progression. Aucune vidéo n’est proposée : elles ne sont pas tournées.',
      fil: 'Académie',
      profil: 'Profil : {discipline}, {niveau}. Modules lus : {lus} sur {total} proposés.',
      sansProfil: 'Sans profil de coureur, seuls les modules communs sont affichés, et aucun n’est enregistré.',
      remplirProfil: 'Remplir le profil de coureur',
      bibliotheque: 'Les cours écrits déjà publiés restent dans la <lien>bibliothèque</lien>.',
      termine: 'Terminé.',
      marquerLu: 'Marquer comme lu',
      enregistrement: 'Enregistrement…',
      manque: {
        profil: 'La progression est gardée sur votre profil de coureur.',
        rpe: 'Ce module se valide après une séance dont l’effort ressenti est noté.',
      },
      liens: { profil: 'Remplir le profil de coureur', rpe: 'Noter une séance' },
    },
    profil: {
      metaTitre: 'Profil de coureur',
      kicker: 'Athlète',
      titre: 'Profil de coureur',
      lead: 'Discipline, objectif, niveau, volume, disponibilités et historique. Ce profil reste privé : il règle l’Académie et le volume de la page Performance, et la page Intelligence reprend votre discipline et votre objectif. Votre coach ne le voit pas. Rien n’est inventé à votre place.',
      fil: 'Profil de coureur',
      discipline: 'Discipline',
      niveau: 'Niveau',
      objectif: 'Objectif',
      objectifIndice: 'La course ou la période que vous préparez. Aucun résultat n’est inventé ici.',
      volume: 'Volume hebdomadaire (minutes)',
      volumeIndice: 'Temps de course visé sur une semaine, de 0 à 1 200 minutes.',
      disponibilites: 'Disponibilités (facultatif)',
      historique: 'Historique (facultatif)',
      historiqueIndice: 'Ce que vous voulez garder en mémoire. Seulement ce que vous écrivez.',
      enregistrer: 'Enregistrer le profil',
      enregistrement: 'Enregistrement…',
    },
  },
  en: {
    academie: {
      metaTitre: 'Academy',
      kicker: 'Academy',
      titre: 'Method modules',
      lead: 'Each module describes a way to read your log. Marking it as read saves your progress. No video is offered: they have not been filmed.',
      fil: 'Academy',
      profil: 'Profile: {discipline}, {niveau}. Modules read: {lus} of {total} offered.',
      sansProfil: 'Without a runner profile, only the common modules are shown, and none is saved.',
      remplirProfil: 'Fill in the runner profile',
      bibliotheque: 'The written lessons already published stay in the <lien>library</lien>.',
      termine: 'Done.',
      marquerLu: 'Mark as read',
      enregistrement: 'Saving…',
      manque: {
        profil: 'Progress is kept on your runner profile.',
        rpe: 'This module is completed after a session with a logged perceived effort.',
      },
      liens: { profil: 'Fill in the runner profile', rpe: 'Log a session' },
    },
    profil: {
      metaTitre: 'Runner profile',
      kicker: 'Athlete',
      titre: 'Runner profile',
      lead: 'Discipline, goal, level, volume, availability and history. This profile stays private: it sets the Academy and the volume on the Performance page, and the Intelligence page shows your discipline and goal. Your coach does not see it. Nothing is made up for you.',
      fil: 'Runner profile',
      discipline: 'Discipline',
      niveau: 'Level',
      objectif: 'Goal',
      objectifIndice: 'The race or period you are training for. No result is made up here.',
      volume: 'Weekly volume (minutes)',
      volumeIndice: 'Running time aimed for over a week, from 0 to 1,200 minutes.',
      disponibilites: 'Availability (optional)',
      historique: 'History (optional)',
      historiqueIndice: 'What you want to keep in mind. Only what you write.',
      enregistrer: 'Save the profile',
      enregistrement: 'Saving…',
    },
  },
});
