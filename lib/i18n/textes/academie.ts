/** Textes des parcours et des quiz de l'Académie, en français et en anglais (docs/academie.md). Anglais à relire. */
import type { ParcoursId } from '@/lib/domain/academie';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesAcademie {
  parcours: Record<ParcoursId, { titre: string; but: string }>;
  /** Marques « {lus} », « {sansErreur} » et « {total} ». */
  avancement: string;
  quizSansProfil: string;
  carte: {
    /** Marque « {n} » : nombre de questions. */
    aFaire: Formes;
    /** Marques « {n} » et « {total} ». */
    enCours: string;
    dernier: string;
    faire: string;
    reprendre: string;
    revoir: string;
  };
  quiz: {
    /** Marque « {module} ». */
    metaTitre: string;
    kicker: string;
    intro: string;
    prive: string;
    relire: string;
    /** Marque « {date} ». */
    reprise: string;
    change: string;
    choisir: string;
    envoyer: string;
    garder: string;
    /** Balise « <lien> » : le profil de coureur. */
    horsProfil: string;
    forfait: string;
    /** Marque « {n} ». */
    limite: string;
    refaire: string;
    portee: string;
    retour: string;
  };
  correction: {
    /** Marques « {n} », le numéro de l'essai, « {correctes} » et « {total} ». */
    titre: string;
    /** Marques « {n} » et « {total} ». */
    resultat: Formes;
    juste: string;
    aRevoir: string;
    /** Marque « {texte} ». */
    votre: string;
    bonne: string;
    source: string;
    changee: string;
  };
  essais: {
    titre: string;
    /** Marques « {n} », « {date} », « {correctes} » et « {total} ». */
    ligne: string;
    /** Marques « {n} » et « {date} ». */
    enCours: string;
    effacer: string;
    effacerTexte: string;
    effacerBouton: string;
  };
  reponses: { gardees: string; effaces: string; manque: Formes };
  refus: {
    compte: string;
    inconnu: string;
    horsProfil: string;
    forfait: string;
    change: string;
    perime: string;
    corrige: string;
    vide: string;
    limite: string;
    trop: string;
  };
  vitrine: {
    titre: string;
    texte: string;
    /** Marque « {n} ». */
    questions: Formes;
    limitesTitre: string;
    limites: readonly string[];
    cours: string;
    productionTitre: string;
    production: readonly string[];
  };
  relecture: string;
  sources: string;
  lecon: string;
  /** Marque « {forfait} ». */
  forfaitRequis: string;
  calculateur: string;
}

export const textesAcademie = textesParLangue<TextesAcademie>({
  fr: {
    parcours: {
      charge: { titre: 'Lire votre charge', but: 'Noter un effort, tenir un volume, comprendre une alerte.' },
      seances: { titre: 'Construire et noter vos séances', but: 'Doser une semaine, puis noter la piste et le trail.' },
      debutant: { titre: 'Parcours débutant', but: 'Observer sa foulée, s’échauffer et revenir au calme.' },
      intermediaire: {
        titre: 'Parcours intermédiaire',
        but: 'Récupérer, puis manger et boire autour de l’effort. Forfait Plus.',
      },
      avance: {
        titre: 'Parcours avancé',
        but: 'Préparation physique générale et préparation mentale. Forfait Performance.',
      },
    },
    avancement: 'Modules lus : {lus} sur {total}. Quiz sans erreur : {sansErreur} sur {total}.',
    quizSansProfil: 'Vos quiz, eux, sont gardés même sans profil.',
    carte: {
      aFaire: { un: 'Quiz de {n} question, pas encore fait.', plusieurs: 'Quiz de {n} questions, pas encore fait.' },
      enCours: 'Quiz commencé. Réponses gardées : {n} sur {total}.',
      dernier: 'Dernier essai du quiz : {n} sur {total}.',
      faire: 'Faire le quiz',
      reprendre: 'Reprendre le quiz',
      revoir: 'Revoir le quiz',
    },
    quiz: {
      metaTitre: 'Quiz : {module}',
      kicker: 'Quiz de l’Académie',
      intro: 'Choisissez une réponse par question. La correction et ses explications s’affichent après l’envoi.',
      prive: 'Personne d’autre ne voit vos réponses ni vos résultats : ni un coach, ni l’équipe.',
      relire: 'Relire le module',
      reprise: 'Vous avez commencé cet essai le {date}. Vos réponses gardées sont déjà choisies.',
      change: 'Le quiz a changé depuis vos réponses du {date}. Elles ne sont pas reprises.',
      choisir: 'Choisissez une réponse.',
      envoyer: 'Voir la correction',
      garder: 'Garder pour plus tard',
      horsProfil:
        'Ce module n’est pas proposé pour votre discipline ou votre niveau. <lien>Revoir votre profil de coureur</lien>',
      forfait: 'Ce module demande un forfait plus élevé.',
      limite: 'Vous avez fait {n} essais de ce quiz, le maximum gardé. Effacez-les pour recommencer.',
      refaire: 'Refaire le quiz',
      portee:
        'Ce résultat décrit vos réponses à ce quiz. Ce n’est ni un certificat, ni une formation reconnue, ni une mesure de votre forme.',
      retour: 'Retour à l’Académie',
    },
    correction: {
      titre: 'Correction de l’essai {n} : {correctes} sur {total}',
      resultat: { un: '{n} bonne réponse sur {total}.', plusieurs: '{n} bonnes réponses sur {total}.' },
      juste: 'Juste',
      aRevoir: 'À revoir',
      votre: 'Votre réponse : {texte}',
      bonne: 'Bonne réponse : {texte}',
      source: 'Dans le module : « {texte} »',
      changee: 'Le quiz a changé depuis cet essai. Son résultat reste, sans le détail.',
    },
    essais: {
      titre: 'Vos essais',
      ligne: 'Essai {n}, le {date} : {correctes} sur {total}.',
      enCours: 'Essai {n}, commencé le {date}, pas encore corrigé.',
      effacer: 'Effacer mes essais de ce quiz',
      effacerTexte: 'Vos réponses et vos résultats à ce quiz sont effacés. Ce geste ne s’annule pas.',
      effacerBouton: 'Effacer mes essais',
    },
    reponses: {
      gardees: 'Réponses gardées. Vous pouvez reprendre ce quiz quand vous voulez.',
      effaces: 'Vos essais de ce quiz sont effacés.',
      manque: { un: 'Il manque {n} réponse.', plusieurs: 'Il manque {n} réponses.' },
    },
    refus: {
      compte: 'Compte introuvable.',
      inconnu: 'Ce module n’existe pas.',
      horsProfil: 'Ce module n’est pas proposé pour votre discipline ou votre niveau.',
      forfait: 'Ce module demande un forfait plus élevé.',
      change: 'Le quiz a changé depuis l’ouverture de la page. Relisez les questions, puis répondez de nouveau.',
      perime: 'Cette page n’est plus à jour. Rechargez-la pour reprendre le quiz.',
      corrige: 'Cet essai est déjà corrigé.',
      vide: 'Choisissez au moins une réponse à garder.',
      limite: 'Vous avez atteint le nombre d’essais gardés pour ce quiz. Effacez-les pour recommencer.',
      trop: 'Trop d’envois en peu de temps. Réessayez dans une heure.',
    },
    vitrine: {
      titre: 'Cinq parcours, un quiz par module',
      texte:
        'Chaque module explique une façon de lire ou de noter votre course. Son quiz se corrige aussitôt, avec une explication par question. Vous gardez votre progression dans Mon espace. Chaque contenu attend une relecture professionnelle.',
      questions: { un: 'quiz de {n} question', plusieurs: 'quiz de {n} questions' },
      limitesTitre: 'Ce qui n’existe pas encore',
      limites: [
        'Aucune vidéo : elles ne sont pas tournées. Tout est écrit.',
        'Aucun certificat et aucune formation reconnue.',
      ],
      cours: 'Lire les cours, sans compte',
      productionTitre: 'Production humaine encore requise',
      production: [
        'Aucune vidéo de technique, d’échauffement ou de préparation physique n’est tournée : captation réelle, droit à l’image et montage restent à produire.',
        'Relecture par une personne qualifiée en santé, en préparation physique et en nutrition du sport.',
        'Gestion administrative des contenus : le catalogue reste dans le code tant que l’édition n’est pas ouverte.',
      ],
    },
    relecture: 'Relecture professionnelle requise.',
    sources: 'Références publiques',
    lecon: 'Leçon',
    forfaitRequis: 'Ce parcours demande le forfait {forfait}.',
    calculateur: 'Ouvrir le calculateur de nutrition sportive',
  },
  en: {
    parcours: {
      charge: { titre: 'Reading your load', but: 'Log an effort, keep a volume, understand an alert.' },
      seances: {
        titre: 'Building and logging your sessions',
        but: 'Balance a week, then log track and trail.',
      },
      debutant: { titre: 'Beginner path', but: 'Watch your stride, warm up and cool down.' },
      intermediaire: {
        titre: 'Intermediate path',
        but: 'Recover, then eat and drink around exercise. Plus plan.',
      },
      avance: {
        titre: 'Advanced path',
        but: 'General physical preparation and mental preparation. Performance plan.',
      },
    },
    avancement: 'Modules read: {lus} of {total}. Quizzes with no mistake: {sansErreur} of {total}.',
    quizSansProfil: 'Your quizzes are saved even without a profile.',
    carte: {
      aFaire: { un: 'Quiz with {n} question, not done yet.', plusieurs: 'Quiz with {n} questions, not done yet.' },
      enCours: 'Quiz started. Answers saved: {n} of {total}.',
      dernier: 'Last quiz attempt: {n} of {total}.',
      faire: 'Take the quiz',
      reprendre: 'Resume the quiz',
      revoir: 'Review the quiz',
    },
    quiz: {
      metaTitre: 'Quiz: {module}',
      kicker: 'Academy quiz',
      intro: 'Choose one answer per question. The correction and its explanations appear after you submit.',
      prive: 'No one else sees your answers or your results: not a coach, not the team.',
      relire: 'Read the module again',
      reprise: 'You started this attempt on {date}. Your saved answers are already selected.',
      change: 'The quiz has changed since your answers of {date}. They are not carried over.',
      choisir: 'Choose an answer.',
      envoyer: 'See the correction',
      garder: 'Save for later',
      horsProfil: 'This module is not offered for your discipline or level. <lien>Review your runner profile</lien>',
      forfait: 'This module needs a higher plan.',
      limite: 'You have made {n} attempts at this quiz, the most we keep. Erase them to start again.',
      refaire: 'Take the quiz again',
      portee:
        'This result describes your answers to this quiz. It is not a certificate, a recognised course or a measure of your fitness.',
      retour: 'Back to the Academy',
    },
    correction: {
      titre: 'Correction of attempt {n}: {correctes} of {total}',
      resultat: { un: '{n} right answer out of {total}.', plusieurs: '{n} right answers out of {total}.' },
      juste: 'Right',
      aRevoir: 'To review',
      votre: 'Your answer: {texte}',
      bonne: 'Right answer: {texte}',
      source: 'In the module: “{texte}”',
      changee: 'The quiz has changed since this attempt. Its result stays, without the detail.',
    },
    essais: {
      titre: 'Your attempts',
      ligne: 'Attempt {n}, on {date}: {correctes} of {total}.',
      enCours: 'Attempt {n}, started on {date}, not corrected yet.',
      effacer: 'Erase my attempts at this quiz',
      effacerTexte: 'Your answers and results for this quiz are erased. This cannot be undone.',
      effacerBouton: 'Erase my attempts',
    },
    reponses: {
      gardees: 'Answers saved. You can resume this quiz whenever you like.',
      effaces: 'Your attempts at this quiz are erased.',
      manque: { un: '{n} answer is missing.', plusieurs: '{n} answers are missing.' },
    },
    refus: {
      compte: 'Account not found.',
      inconnu: 'This module does not exist.',
      horsProfil: 'This module is not offered for your discipline or level.',
      forfait: 'This module needs a higher plan.',
      change: 'The quiz has changed since you opened the page. Read the questions again, then answer.',
      perime: 'This page is out of date. Reload it to resume the quiz.',
      corrige: 'This attempt has already been corrected.',
      vide: 'Choose at least one answer to save.',
      limite: 'You have reached the number of attempts kept for this quiz. Erase them to start again.',
      trop: 'Too many submissions in a short time. Try again in an hour.',
    },
    vitrine: {
      titre: 'Five paths, one quiz per module',
      texte:
        'Each module explains a way to read or log your running. Its quiz is corrected right away, with an explanation for each question. Your progress is kept in My space. Each item still needs professional review.',
      questions: { un: 'quiz with {n} question', plusieurs: 'quiz with {n} questions' },
      limitesTitre: 'What does not exist yet',
      limites: [
        'No video: they have not been filmed. Everything is written.',
        'No certificate and no recognised course.',
      ],
      cours: 'Read the lessons, no account needed',
      productionTitre: 'Human production still required',
      production: [
        'No technique, warm-up or strength video has been filmed: real capture, image rights and editing remain to be produced.',
        'Review by a qualified person in health, physical preparation and sports nutrition.',
        'Admin editing of contents: the catalogue stays in code until editing is opened.',
      ],
    },
    relecture: 'Professional review required.',
    sources: 'Public references',
    lecon: 'Lesson',
    forfaitRequis: 'This path needs the {forfait} plan.',
    calculateur: 'Open the sports nutrition calculator',
  },
});
