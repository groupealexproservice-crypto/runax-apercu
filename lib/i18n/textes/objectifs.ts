/** Textes des objectifs (Mon espace) : liste, fiche, formulaire, résultat, et lien avec une sortie du journal. */
import type { ErreurSaisie, EtatObjectif, NatureObjectif, PrioriteObjectif } from '@/lib/domain/objectifs';
import type { Formes } from '../remplir';
import { textesParLangue } from '../typographie';

/** Raison d'un refus du service (lib/serveur/objectifs.ts). */
export type RefusObjectif =
  | 'introuvable'
  | 'change'
  | 'dejaListe'
  | 'tropNombreux'
  | 'pasEncore'
  | 'dejaTermine'
  | 'sortieInconnue'
  | 'sortieIncompatible'
  | 'sortieReliee';

export interface TextesObjectifs {
  metaTitre: string;
  titre: string;
  lead: string;
  ajouter: string;
  ajouterTitre: string;
  ajouterLead: string;
  modifierTitre: string;
  vide: string;
  prochaine: { titre: string; vide: string; ajouter: string; tous: string };
  groupes: { aVenir: string; aConclure: string; termines: string; abandonnes: string };
  aConclureIndice: string;
  compte: { jour: string; demain: string; hier: string; avant: string; apres: string; semaines: Formes };
  natures: Record<NatureObjectif, string>;
  priorites: Record<PrioriteObjectif, string>;
  etats: Record<EtatObjectif, string>;
  champs: {
    nature: string;
    choixNature: Record<NatureObjectif, string>;
    titre: string;
    titreIndice: string;
    date: string;
    dateIndice: string;
    distance: string;
    distanceIndice: string;
    sansDistance: string;
    autre: string;
    autreDistance: string;
    autreDistanceIndice: string;
    priorite: string;
    choixPriorite: Record<PrioriteObjectif, string>;
    temps: string;
    tempsIndice: string;
    terrain: string;
    sansTerrain: string;
    fuseau: string;
    fuseauIndice: string;
    note: string;
    noteIndice: string;
    enregistrer: string;
    ajouter: string;
  };
  erreurs: Record<ErreurSaisie, string>;
  refus: Record<RefusObjectif, string>;
  fiche: { distance: string; tempsVise: string; terrain: string; note: string };
  gestion: string;
  modifier: string;
  resultat: {
    titre: string;
    attente: string;
    sortie: string;
    sansSortie: string;
    aucuneCandidate: string;
    ajouterSortie: string;
    temps: string;
    tempsIndice: string;
    enregistrer: string;
    /** Même geste, pour un but sans distance. */
    atteint: string;
    enregistre: string;
    changer: string;
    ecrit: string;
    lu: string;
    allure: string;
    sansTemps: string;
    voirSortie: string;
    plusVite: string;
    egal: string;
    plusLent: string;
    autreDistance: string;
    retirer: string;
    retirerIndice: string;
    retirerBouton: string;
  };
  abandonner: string;
  abandonnerIndice: string;
  abandonnerBouton: string;
  reprendre: string;
  supprimer: string;
  supprimerIndice: string;
  supprimerBouton: string;
  laboratoire: { suivie: string; explication: string; lien: string };
  passeport: { explication: string; lien: string };
  /** Qui d'autre voit quoi, selon le suivi et les accords du moment. */
  regards: { personne: string; coachVoit: string; coachVoitCelle: string; coachNeVoitPas: string; lien: string };
  sortie: { titre: string; resultatDe: string; proposition: string; relier: string; reliee: string };
}

export const textesObjectifs = textesParLangue<TextesObjectifs>({
  fr: {
    metaTitre: 'Objectifs',
    titre: 'Vos objectifs',
    lead: 'Vos courses et vos buts personnels, du plus proche au plus lointain, et ce qu’il en a été.',
    ajouter: 'Ajouter un objectif',
    ajouterTitre: 'Nouvel objectif',
    ajouterLead:
      'Une date et une distance suffisent pour une course. Le reste est facultatif et se change à tout moment.',
    modifierTitre: 'Modifier l’objectif',
    vide: 'Aucun objectif pour l’instant. Ajoutez votre prochaine course ou un but à vous : son compte à rebours commencera ici.',
    prochaine: {
      titre: 'Prochaine course',
      vide: 'Aucune course prévue. Ajoutez la vôtre pour suivre son compte à rebours.',
      ajouter: 'Ajouter une course',
      tous: 'Tous vos objectifs',
    },
    groupes: { aVenir: 'À venir', aConclure: 'À conclure', termines: 'Terminés', abandonnes: 'Abandonnés' },
    aConclureIndice: 'La date est passée. Notez le résultat, ou abandonnez l’objectif.',
    compte: {
      jour: 'Aujourd’hui',
      demain: 'Demain',
      hier: 'Hier',
      avant: 'Dans {n} jours',
      apres: 'Il y a {n} jours',
      semaines: { un: '{n} semaine entière d’ici là', plusieurs: '{n} semaines entières d’ici là' },
    },
    natures: { course: 'Course', personnel: 'But personnel' },
    priorites: { A: 'Priorité A', B: 'Priorité B', C: 'Priorité C' },
    etats: { prevu: 'Prévu', couru: 'Terminé', abandonne: 'Abandonné' },
    champs: {
      nature: 'Ce que vous visez',
      choixNature: { course: 'Une course', personnel: 'Un but personnel' },
      titre: 'Nom',
      titreIndice: 'Facultatif pour une course : sans nom, elle s’affiche sous sa distance.',
      date: 'Date',
      dateIndice: 'Le jour de la course, ou celui où vous voulez avoir atteint votre but.',
      distance: 'Distance',
      distanceIndice: 'Demandée pour une course, facultative pour un but personnel.',
      sansDistance: 'Sans distance',
      autre: 'Autre distance',
      autreDistance: 'Distance en kilomètres',
      autreDistanceIndice: 'Par exemple 12,5.',
      priorite: 'Priorité',
      choixPriorite: {
        A: 'A : l’objectif principal',
        B: 'B : une étape importante',
        C: 'C : pour le plaisir ou l’entraînement',
      },
      temps: 'Temps visé',
      tempsIndice: 'Facultatif. Écrivez 45:00 pour 45 minutes, 3:45:00 pour 3 h 45.',
      terrain: 'Terrain',
      sansTerrain: 'Non précisé',
      fuseau: 'Fuseau horaire du lieu',
      fuseauIndice: 'Le compte à rebours change de jour à minuit, à l’heure de ce lieu.',
      note: 'Note',
      noteIndice: 'Facultatif, {max} caractères au plus. Personne d’autre ne la lit.',
      enregistrer: 'Enregistrer',
      ajouter: 'Ajouter l’objectif',
    },
    erreurs: {
      choix: 'Choisissez une valeur de la liste.',
      titreAbsent: 'Donnez un nom à votre but : c’est lui qui le décrit.',
      titreLong: 'Le nom compte {titreMax} caractères au plus.',
      date: 'Indiquez une date du calendrier, à partir du 1er janvier 1950.',
      dateLointaine: 'Choisissez une date plus proche : un objectif se fixe jusqu’à {annees} ans d’avance.',
      distanceAbsente: 'Indiquez la distance de la course.',
      distance: 'Indiquez une distance en kilomètres, jusqu’à {kmMax}, par exemple 12,5.',
      temps: 'Écrivez le temps avec des deux-points, 72 heures au plus : 45:00 ou 3:45:00.',
      tempsImpossible:
        'Ce temps est trop court pour cette distance. 1:45 se lit 1 minute 45 ; pour 1 h 45, écrivez 1:45:00.',
      tempsSansDistance: 'Un temps visé se lit sur une distance : indiquez-la aussi.',
      noteLongue: 'La note compte {noteMax} caractères au plus.',
    },
    refus: {
      introuvable: 'Objectif introuvable.',
      change:
        'Cet objectif a changé depuis l’ouverture de cette page. Rechargez-la pour partir de sa dernière version.',
      dejaListe:
        'Cette course est déjà dans vos objectifs, le même jour et sur la même distance. Ouvrez-la pour la compléter ou la reprendre.',
      tropNombreux: 'Vous avez {max} objectifs, le maximum. Supprimez-en un pour en ajouter un autre.',
      pasEncore: 'Cette course n’a pas encore eu lieu. Son résultat se note à partir du jour même.',
      dejaTermine: 'Cet objectif a déjà un résultat. Retirez-le d’abord.',
      sortieInconnue: 'Sortie introuvable dans votre journal.',
      sortieIncompatible:
        'Le résultat d’une course est une course à pied du même jour, à un jour près. Changez la date ou la sortie.',
      sortieReliee: 'Cette sortie est déjà le résultat de « {nom} ».',
    },
    fiche: {
      distance: 'Distance',
      tempsVise: 'Temps visé',
      terrain: 'Terrain',
      note: 'Note',
    },
    gestion: 'Gérer cet objectif',
    modifier: 'Modifier',
    resultat: {
      titre: 'Résultat',
      attente: 'Le résultat se notera ici à partir du {date}.',
      sortie: 'Sortie du journal',
      sansSortie: 'Aucune sortie',
      aucuneCandidate: 'Votre journal n’a aucune course à pied à cette date, à un jour près.',
      ajouterSortie: 'Ajouter une sortie au journal',
      temps: 'Temps officiel',
      tempsIndice: 'Facultatif. S’il est écrit, il passe avant le temps de la sortie.',
      enregistrer: 'Enregistrer le résultat',
      atteint: 'Marquer comme atteint',
      enregistre: 'Résultat enregistré.',
      changer: 'Changer le résultat',
      ecrit: 'Temps écrit par vous',
      lu: 'Temps lu dans votre sortie',
      allure: 'Allure moyenne',
      sansTemps: 'Terminé, sans temps noté.',
      voirSortie: 'Voir la sortie « {titre} »',
      plusVite: 'Objectif atteint, avec {ecart} d’avance sur le temps visé.',
      egal: 'Objectif atteint, à la seconde près.',
      plusLent: '{ecart} de plus que le temps visé.',
      autreDistance:
        'Votre sortie fait {sortie} km, l’objectif {objectif} km : son temps ne se compare pas au temps visé. Écrivez le temps officiel pour les comparer.',
      retirer: 'Retirer le résultat',
      retirerIndice: 'L’objectif redevient prévu. La sortie reste dans votre journal.',
      retirerBouton: 'Retirer le résultat',
    },
    abandonner: 'Abandonner cet objectif',
    abandonnerIndice: 'Il reste dans votre liste, sans compte à rebours. Vous pourrez le reprendre.',
    abandonnerBouton: 'Abandonner l’objectif',
    reprendre: 'Reprendre cet objectif',
    supprimer: 'Supprimer cet objectif',
    supprimerIndice:
      'Il est effacé, avec sa note, son résultat, ses stratégies et ses répétitions. Les sorties de votre journal restent.',
    supprimerBouton: 'Supprimer l’objectif',
    laboratoire: {
      suivie: 'Suivie par le laboratoire',
      explication: 'Le laboratoire de performance suit votre prochaine course A sur 10 km, semi-marathon ou marathon.',
      lien: 'Ouvrir le laboratoire',
    },
    passeport: {
      explication: 'Vos résultats rejoignent votre passeport de carrière, avec leur source.',
      lien: 'Ouvrir le passeport',
    },
    regards: {
      personne: 'Personne d’autre que vous ne voit vos objectifs.',
      coachVoit:
        'Votre coach voit la course suivie par le laboratoire : date, distance, temps visé et temps écrit. Le nom, la note et vos autres objectifs restent à vous.',
      coachVoitCelle:
        'Votre coach voit la date, la distance, le temps visé et le temps écrit de cette course. Son nom et sa note restent à vous.',
      coachNeVoitPas:
        'Votre coach ne voit aucun de vos objectifs. Vous pouvez lui montrer la course suivie par le laboratoire.',
      lien: 'Choisir ce que votre coach voit',
    },
    sortie: {
      titre: 'Objectif',
      // Le lien montre le nom que la personne a donné à son objectif.
      resultatDe: 'Cette sortie est le résultat de l’objectif <lien>nommé ici</lien>.',
      proposition: 'Vous aviez prévu <lien>cette course</lien>. Cette sortie en est-elle le résultat ?',
      relier: 'Oui, relier cette sortie',
      reliee: 'Sortie reliée à votre objectif.',
    },
  },
  en: {
    metaTitre: 'Goals',
    titre: 'Your goals',
    lead: 'Your races and personal goals, nearest first, and how they turned out.',
    ajouter: 'Add a goal',
    ajouterTitre: 'New goal',
    ajouterLead: 'A date and a distance are enough for a race. Everything else is optional and can change at any time.',
    modifierTitre: 'Edit the goal',
    vide: 'No goals yet. Add your next race or a goal of your own: its countdown will start here.',
    prochaine: {
      titre: 'Next race',
      vide: 'No race planned. Add yours to follow its countdown.',
      ajouter: 'Add a race',
      tous: 'All your goals',
    },
    groupes: { aVenir: 'Upcoming', aConclure: 'To wrap up', termines: 'Finished', abandonnes: 'Dropped' },
    aConclureIndice: 'The date has passed. Record the result, or drop the goal.',
    compte: {
      jour: 'Today',
      demain: 'Tomorrow',
      hier: 'Yesterday',
      avant: 'In {n} days',
      apres: '{n} days ago',
      semaines: { un: '{n} full week to go', plusieurs: '{n} full weeks to go' },
    },
    natures: { course: 'Race', personnel: 'Personal goal' },
    priorites: { A: 'Priority A', B: 'Priority B', C: 'Priority C' },
    etats: { prevu: 'Planned', couru: 'Finished', abandonne: 'Dropped' },
    champs: {
      nature: 'What you are aiming for',
      choixNature: { course: 'A race', personnel: 'A personal goal' },
      titre: 'Name',
      titreIndice: 'Optional for a race: without a name, it shows under its distance.',
      date: 'Date',
      dateIndice: 'Race day, or the day you want to have reached your goal.',
      distance: 'Distance',
      distanceIndice: 'Needed for a race, optional for a personal goal.',
      sansDistance: 'No distance',
      autre: 'Another distance',
      autreDistance: 'Distance in kilometers',
      autreDistanceIndice: 'For example 12.5.',
      priorite: 'Priority',
      choixPriorite: {
        A: 'A: your main goal',
        B: 'B: an important step',
        C: 'C: for fun or training',
      },
      temps: 'Goal time',
      tempsIndice: 'Optional. Write 45:00 for 45 minutes, 3:45:00 for 3 h 45 min.',
      terrain: 'Terrain',
      sansTerrain: 'Not specified',
      fuseau: 'Time zone of the place',
      fuseauIndice: 'The countdown moves to the next day at midnight, local time there.',
      note: 'Note',
      noteIndice: 'Optional, up to {max} characters. Nobody else reads it.',
      enregistrer: 'Save',
      ajouter: 'Add the goal',
    },
    erreurs: {
      choix: 'Choose a value from the list.',
      titreAbsent: 'Give your goal a name: it is what describes it.',
      titreLong: 'The name can be up to {titreMax} characters long.',
      date: 'Enter a calendar date, from January 1, 1950 onwards.',
      dateLointaine: 'Choose a closer date: a goal can be set up to {annees} years ahead.',
      distanceAbsente: 'Enter the race distance.',
      distance: 'Enter a distance in kilometers, up to {kmMax}, for example 12.5.',
      temps: 'Write the time with colons, 72 hours at most: 45:00 or 3:45:00.',
      tempsImpossible:
        'This time is too short for this distance. 1:45 reads as 1 minute 45; for 1 h 45 min, write 1:45:00.',
      tempsSansDistance: 'A goal time applies to a distance: enter it too.',
      noteLongue: 'The note can be up to {noteMax} characters long.',
    },
    refus: {
      introuvable: 'Goal not found.',
      change: 'This goal has changed since you opened this page. Reload it to start from the latest version.',
      dejaListe:
        'This race is already in your goals, on the same day and over the same distance. Open it to complete it or resume it.',
      tropNombreux: 'You have {max} goals, the maximum. Delete one to add another.',
      pasEncore: 'This race has not taken place yet. Its result can be recorded from race day.',
      dejaTermine: 'This goal already has a result. Remove it first.',
      sortieInconnue: 'Run not found in your journal.',
      sortieIncompatible:
        'The result of a race is a run from the same day, give or take one day. Change the date or the run.',
      sortieReliee: 'This run is already the result of “{nom}”.',
    },
    fiche: {
      distance: 'Distance',
      tempsVise: 'Goal time',
      terrain: 'Terrain',
      note: 'Note',
    },
    gestion: 'Manage this goal',
    modifier: 'Edit',
    resultat: {
      titre: 'Result',
      attente: 'You can record the result here from {date}.',
      sortie: 'Run from the journal',
      sansSortie: 'No run',
      aucuneCandidate: 'Your journal has no run on this date, give or take one day.',
      ajouterSortie: 'Add a run to the journal',
      temps: 'Official time',
      tempsIndice: 'Optional. If you write it, it takes precedence over the time of the run.',
      enregistrer: 'Save the result',
      atteint: 'Mark as reached',
      enregistre: 'Result saved.',
      changer: 'Change the result',
      ecrit: 'Time written by you',
      lu: 'Time read from your run',
      allure: 'Average pace',
      sansTemps: 'Finished, no time recorded.',
      voirSortie: 'See the run “{titre}”',
      plusVite: 'Goal reached, {ecart} ahead of your goal time.',
      egal: 'Goal reached, to the second.',
      plusLent: '{ecart} over your goal time.',
      autreDistance:
        'Your run is {sortie} km and the goal {objectif} km: its time cannot be compared with your goal time. Write the official time to compare them.',
      retirer: 'Remove the result',
      retirerIndice: 'The goal goes back to planned. The run stays in your journal.',
      retirerBouton: 'Remove the result',
    },
    abandonner: 'Drop this goal',
    abandonnerIndice: 'It stays in your list, without a countdown. You can resume it later.',
    abandonnerBouton: 'Drop the goal',
    reprendre: 'Resume this goal',
    supprimer: 'Delete this goal',
    supprimerIndice:
      'It is erased, with its note, its result, its strategies and its rehearsals. The runs in your journal stay.',
    supprimerBouton: 'Delete the goal',
    laboratoire: {
      suivie: 'Followed by the lab',
      explication: 'The performance lab follows your next A race over 10 km, half marathon or marathon.',
      lien: 'Open the lab',
    },
    passeport: {
      explication: 'Your results join your career passport, with their source.',
      lien: 'Open the passport',
    },
    regards: {
      personne: 'Nobody but you can see your goals.',
      coachVoit:
        'Your coach can see the race followed by the lab: date, distance, goal time and written time. The name, the note and your other goals stay yours.',
      coachVoitCelle:
        'Your coach can see the date, distance, goal time and written time of this race. Its name and note stay yours.',
      coachNeVoitPas: 'Your coach cannot see any of your goals. You can show them the race followed by the lab.',
      lien: 'Choose what your coach sees',
    },
    sortie: {
      titre: 'Goal',
      resultatDe: 'This run is the result of the goal <lien>named here</lien>.',
      proposition: 'You had planned <lien>this race</lien>. Is this run its result?',
      relier: 'Yes, link this run',
      reliee: 'Run linked to your goal.',
    },
  },
});
