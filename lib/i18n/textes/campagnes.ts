/**
 * Textes des challenges collectifs, par langue : catalogue (/challenges), page d'un challenge, règlement et carte de Mon
 * espace. Même type dans les deux langues ; tests/unit/langues.test.ts vérifie la même forme et les mêmes marques. Titre,
 * accroche et description d'un challenge sont écrits par l'équipe dans chaque langue ; les phrases du règlement viennent
 * de ses paramètres (lib/domain/campagnes.ts) ; les réponses des actions sont dans messages/*.json (« campaigns »). Aucun
 * nom, aucun rang. Marques, codes et lots : ./partenaires.ts. Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { PhaseCampagne } from '@/lib/domain/campagnes';
import type { RaisonExclusion } from '@/lib/domain/contributions';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface Etape {
  titre: string;
  texte: string;
}

interface TextesCampagnes {
  nom: string;
  phases: Record<PhaseCampagne, string>;
  /** Marques « {debut} » et « {fin} ». */
  periode: string;
  /** Marque « {date} ». */
  journee: string;
  demonstration: { etiquette: string; texte: string };
  catalogue: {
    metaTitre: string;
    description: string;
    titre: string;
    lead: string;
    filtresNom: string;
    filtres: Record<PhaseCampagne | 'tous', string>;
    vide: Record<PhaseCampagne | 'tous', string>;
    videSuite: string;
    videCompte: string;
    videJournal: string;
    /** Balise « <lien> » : challenges entre membres. */
    membres: string;
  };
  faits: { dates: string; heure: string; objectif: string; sansObjectif: string; prix: string; gratuit: string };
  rejoindre: {
    bouton: string;
    revenir: string;
    compte: string;
    inscrit: string;
    /** Marque « {date} ». */
    avant: string;
    /** Balise « <lien> » : sécurité du compte. */
    confirmer: string;
    /** Balise « <lien> » : politique en vigueur. */
    politique: string;
    termine: string;
    reglement: string;
  };
  total: {
    titre: string;
    /** Marques « {km} » et « {objectif} ». */
    avecObjectif: string;
    /** Marque « {km} ». */
    sansObjectif: string;
    /** Marque « {part} ». */
    part: string;
    partMinime: string;
    atteint: string;
    participants: Formes;
    sorties: Formes;
    /** Marques « {participants} » et « {sorties} ». */
    detail: string;
    /** Marque « {date} ». */
    calcule: string;
    /** Marque « {n} ». */
    seuil: string;
    /** Marque « {date} ». */
    aVenir: string;
  };
  moi: {
    titre: string;
    /** Marque « {date} ». */
    depuis: string;
    quittee: string;
    distance: string;
    sorties: string;
    semaines: string;
    /** Marques « {n} » et « {total} ». */
    semainesValeur: string;
    vide: string;
    ajouter: string;
    importer: string;
    listeTitre: string;
    comptee: string;
    /** Marques « {km} » et « {date} ». */
    sortie: string;
    deplacee: string;
    autres: Formes;
    /** « <lien> » entoure le lien vers les réglages. */
    notifications: string;
    quitterTitre: string;
    quitterTexte: string;
    quitterBouton: string;
  };
  semaines: {
    titre: string;
    lead: string;
    /** Marque « {n} ». */
    numero: string;
    etats: { aVenir: string; enCours: string; correction: string; close: string };
    /** Marque « {km} ». */
    groupe: string;
    moi: { validee: string; aValider: string; nonValidee: string };
    /** Marque « {km} ». */
    mienne: string;
  };
  raisons: Record<RaisonExclusion | 'aucune-sortie', string>;
  etapes: {
    titre: string;
    rejoindre: Etape;
    noter: { titre: string; avecSaisie: string; sansSaisie: string };
    /** Marque « {km} » dans le texte. */
    valider: Etape;
  };
  description: string;
  questions: {
    titre: string;
    prix: { q: string; r: string };
    /** Marque « {n} » dans la réponse. */
    vie: { q: string; r: string };
    raison: { q: string; r: string };
    montre: { q: string; avecSaisie: string; sansSaisie: string };
    plan: { q: string; r: string };
    correction: { q: string; r: string };
    lots: { q: string; r: string };
    depart: { q: string; r: string };
  };
  reglement: {
    titre: string;
    /** Marque « {titre} ». */
    metaTitre: string;
    lead: string;
    /** Marques « {n} » et « {date} ». */
    version: string;
    lien: string;
    /** Marque « {n} ». */
    versionTitre: string;
    etats: { enVigueur: string; aVenir: string; remplacee: string };
    /** Marque « {date} ». */
    effet: string;
    change: string;
    retour: string;
  };
  espace: {
    titre: string;
    /** Marque « {n} » ; l'état de la semaine suit. */
    semaine: string;
    /** Marque « {km} ». */
    mes: string;
    /** Marque « {date} ». */
    debut: string;
    ouvrir: string;
    /** Marque « {titre} ». */
    invitation: string;
    decouvrir: string;
  };
}

export const textesCampagnes = textesParLangue<TextesCampagnes>({
  fr: {
    nom: 'Challenge collectif',
    phases: { 'en-cours': 'En cours', 'a-venir': 'À venir', terminee: 'Terminé' },
    periode: 'Du {debut} au {fin}',
    journee: 'Le {date}',
    demonstration: {
      etiquette: 'Démonstration',
      texte: 'Page de démonstration : ces participants et ces distances sont fictifs.',
    },
    catalogue: {
      metaTitre: 'Challenges collectifs',
      description: `Les challenges collectifs de ${MARQUE} : un total commun, une sortie par semaine pour participer, aucun classement. Gratuit.`,
      titre: 'Challenges collectifs',
      lead: 'Vos sorties s’ajoutent à celles des autres pour atteindre un même total. Une sortie par semaine suffit, à votre allure.',
      filtresNom: 'Filtrer les challenges',
      filtres: { tous: 'Tous', 'en-cours': 'En cours', 'a-venir': 'À venir', terminee: 'Terminés' },
      vide: {
        tous: 'Aucun challenge collectif n’est publié pour l’instant.',
        'en-cours': 'Aucun challenge collectif n’est en cours.',
        'a-venir': 'Aucun challenge collectif n’est annoncé.',
        terminee: 'Aucun challenge collectif n’est terminé.',
      },
      videSuite: 'En attendant, notez vos sorties dans votre journal.',
      videCompte: 'Créer un compte',
      videJournal: 'Ouvrir mon journal',
      membres:
        'Les membres créent aussi leurs propres challenges, entre eux ou dans un club. <lien>Voir les challenges entre membres</lien>',
    },
    faits: {
      dates: 'Dates',
      heure: 'Fuseau horaire',
      objectif: 'Objectif commun',
      sansObjectif: 'Aucun : seul compte le total',
      prix: 'Participation',
      gratuit: 'Gratuite',
    },
    rejoindre: {
      bouton: 'Rejoindre le challenge',
      revenir: 'Revenir dans le challenge',
      compte: 'J’ai déjà un compte',
      inscrit: 'Vous participez à ce challenge.',
      avant: 'Vos sorties compteront à partir du {date}.',
      confirmer:
        'Pour rejoindre le challenge, confirmez d’abord votre adresse courriel : le lien est dans le message reçu à l’inscription. <lien>Recevoir un nouveau lien</lien>',
      politique:
        'Pour rejoindre le challenge, acceptez d’abord la version en vigueur de la politique de confidentialité. <lien>Lire et accepter</lien>',
      termine: 'Ce challenge est terminé : les inscriptions sont closes.',
      reglement: 'Lire le règlement',
    },
    total: {
      titre: 'Le total du groupe',
      avecObjectif: '{km} km sur {objectif} km',
      sansObjectif: '{km} km parcourus ensemble',
      part: '{part} de l’objectif',
      partMinime: 'Moins de 1 % de l’objectif',
      atteint: 'Objectif atteint',
      participants: { un: '{n} participant', plusieurs: '{n} participants' },
      sorties: { un: '{n} sortie comptée', plusieurs: '{n} sorties comptées' },
      detail: '{participants}, {sorties}.',
      calcule: 'Calculé le {date} (heure de Montréal).',
      seuil: 'Le total s’affiche à partir de {n} participants. En dessous, il parlerait de quelqu’un en particulier.',
      aVenir: 'Le compteur démarre le {date}.',
    },
    moi: {
      titre: 'Votre participation',
      depuis: 'Vous participez depuis le {date}.',
      quittee:
        'Vous avez quitté ce challenge. Vos kilomètres des semaines closes restent dans le total ; les autres en sont sortis.',
      distance: 'Vos kilomètres',
      sorties: 'Sorties comptées',
      semaines: 'Semaines validées',
      semainesValeur: '{n} sur {total}',
      vide: 'Aucune sortie ne compte encore. La prochaine entrera dans le total dès que vous l’ajouterez.',
      ajouter: 'Ajouter une sortie',
      importer: 'Importer un fichier',
      listeTitre: 'Vos sorties pendant le challenge',
      comptee: 'Comptée',
      sortie: '{km} km, le {date}',
      deplacee: 'Sortie déplacée hors des dates du challenge',
      autres: { un: 'Voir {n} autre sortie', plusieurs: 'Voir {n} autres sorties' },
      notifications: 'Départ, semaine validée, rappel : <lien>choisissez ce que vous recevez</lien>.',
      quitterTitre: 'Quitter le challenge',
      quitterTexte:
        'Vos kilomètres des semaines encore ouvertes sortiront du total. Vous pourrez revenir tant que le challenge n’est pas terminé.',
      quitterBouton: 'Confirmer mon départ',
    },
    semaines: {
      titre: 'Semaine par semaine',
      lead: 'Une seule sortie qui compte valide la semaine.',
      numero: 'Semaine {n}',
      etats: {
        aVenir: 'À venir',
        enCours: 'En cours',
        correction: 'Terminée, encore modifiable',
        close: 'Close',
      },
      groupe: '{km} km ensemble',
      moi: { validee: 'Validée', aValider: 'À valider', nonValidee: 'Non validée' },
      mienne: 'Vous : {km} km',
    },
    raisons: {
      'hors-periode': 'Courue hors des dates du challenge.',
      'avant-inscription': 'Courue avant votre inscription.',
      sport: 'Cette activité n’est pas acceptée par le règlement.',
      terrain: 'Terrain non accepté par le règlement, ou non précisé.',
      'saisie-manuelle': 'Écrite à la main : ce challenge demande un fichier ou un enregistrement en direct.',
      distance: 'Plus courte que la distance minimale.',
      'a-verifier': 'Plus rapide que les records du monde : vérifiez sa distance et sa durée.',
      doublon: 'Déjà comptée : c’est la même sortie, venue d’une autre source.',
      plafond: 'Le plafond de la journée était déjà atteint.',
      'semaine-close': 'Ajoutée ou corrigée après la clôture de sa semaine.',
      masquee: 'Masquée par la modération.',
      origine: 'Les sorties venues de Strava ne comptent pas.',
      'aucune-sortie': 'Aucune sortie cette semaine-là.',
    },
    etapes: {
      titre: 'Comment participer',
      rejoindre: {
        titre: 'Rejoignez le challenge',
        texte:
          'Il faut un compte gratuit et une adresse courriel confirmée. Vous pouvez arriver en cours de route, et partir quand vous voulez.',
      },
      noter: {
        titre: 'Notez vos sorties',
        avecSaisie:
          'Importez le fichier de votre montre, enregistrez la sortie en direct ou écrivez-la dans votre journal.',
        sansSaisie: 'Importez le fichier de votre montre, ou enregistrez la sortie en direct.',
      },
      valider: {
        titre: 'Validez votre semaine',
        texte:
          'Une seule sortie d’au moins {km} km suffit. Courir davantage ne donne aucun avantage : gardez vos jours de repos.',
      },
    },
    description: 'Le challenge',
    questions: {
      titre: 'Questions fréquentes',
      prix: {
        q: 'Faut-il payer ?',
        r: 'Non. Participer est gratuit. Le coaching est une offre à part, sans effet sur le challenge.',
      },
      vie: {
        q: 'Qui voit mes sorties ?',
        r: 'Personne de plus qu’avant. La page n’affiche que des sommes, sans nom ni tracé, à partir de {n} participants. Vos réglages de partage ne changent pas.',
      },
      raison: {
        q: 'Pourquoi une sortie ne compte-t-elle pas ?',
        r: 'Après votre inscription, cette page donne la raison de chaque sortie écartée. Corrigez-la dans votre journal si besoin : le total se met à jour aussitôt.',
      },
      montre: {
        q: 'Faut-il une montre ?',
        avecSaisie: 'Non. Une sortie écrite à la main compte aussi.',
        sansSaisie:
          'Non, mais une sortie écrite à la main ne compte pas : enregistrez-la en direct sur votre téléphone.',
      },
      plan: {
        q: 'Je suis un plan d’entraînement : dois-je courir plus ?',
        r: 'Non. Votre plan passe d’abord, et le challenge ne le modifie jamais. Une sortie par semaine suffit.',
      },
      correction: {
        q: 'Et si je corrige ou supprime une sortie ?',
        r: 'Le total suit, tant que la semaine de cette sortie n’est pas close. Une semaine close garde sa somme.',
      },
      lots: { q: 'Y a-t-il des lots à gagner ?', r: 'Non. Ce challenge n’a ni lot, ni tirage, ni classement.' },
      depart: { q: 'Puis-je quitter le challenge ?', r: 'Oui, à tout moment, depuis cette page.' },
    },
    reglement: {
      titre: 'Règlement',
      metaTitre: 'Règlement : {titre}',
      lead: 'Une sortie suit la version en vigueur le jour où elle a été courue. Les versions précédentes restent lisibles ici.',
      version: 'Version {n}, applicable à partir du {date}.',
      lien: 'Lire toutes les versions',
      versionTitre: 'Version {n}',
      etats: { enVigueur: 'En vigueur', aVenir: 'À venir', remplacee: 'Remplacée' },
      effet: 'Applicable à partir du {date}.',
      change: 'Ce qui change :',
      retour: 'Retour au challenge',
    },
    espace: {
      titre: 'Challenge collectif',
      semaine: 'Challenge collectif, semaine {n} :',
      mes: 'Vous avez ajouté {km} km.',
      debut: 'Ce challenge collectif commence le {date}.',
      ouvrir: 'Voir le challenge',
      invitation: '« {titre} » est ouvert à tous les membres.',
      decouvrir: 'Découvrir le challenge',
    },
  },
  en: {
    nom: 'Group challenge',
    phases: { 'en-cours': 'Under way', 'a-venir': 'Upcoming', terminee: 'Finished' },
    periode: 'From {debut} to {fin}',
    journee: 'On {date}',
    demonstration: {
      etiquette: 'Demonstration',
      texte: 'Demonstration page: these participants and distances are made up.',
    },
    catalogue: {
      metaTitre: 'Group challenges',
      description: `${MARQUE} group challenges: one shared total, one run a week to take part, no ranking. Free.`,
      titre: 'Group challenges',
      lead: 'Your runs add up with everyone else’s to reach one shared total. One run a week is enough, at your own pace.',
      filtresNom: 'Filter the challenges',
      filtres: { tous: 'All', 'en-cours': 'Under way', 'a-venir': 'Upcoming', terminee: 'Finished' },
      vide: {
        tous: 'No group challenge has been published yet.',
        'en-cours': 'No group challenge is under way.',
        'a-venir': 'No group challenge has been announced.',
        terminee: 'No group challenge has finished yet.',
      },
      videSuite: 'In the meantime, record your runs in your log.',
      videCompte: 'Create an account',
      videJournal: 'Open my log',
      membres:
        'Members also create their own challenges, among themselves or in a club. <lien>See member challenges</lien>',
    },
    faits: {
      dates: 'Dates',
      heure: 'Time zone',
      objectif: 'Shared goal',
      sansObjectif: 'None: only the total matters',
      prix: 'Taking part',
      gratuit: 'Free',
    },
    rejoindre: {
      bouton: 'Join the challenge',
      revenir: 'Come back to the challenge',
      compte: 'I already have an account',
      inscrit: 'You are taking part in this challenge.',
      avant: 'Your runs will count from {date}.',
      confirmer:
        'To join the challenge, first confirm your email address: the link is in the message you received when you signed up. <lien>Get a new link</lien>',
      politique:
        'To join the challenge, first accept the current version of the privacy policy. <lien>Read and accept</lien>',
      termine: 'This challenge is over: registration is closed.',
      reglement: 'Read the rules',
    },
    total: {
      titre: 'The group’s total',
      avecObjectif: '{km} km out of {objectif} km',
      sansObjectif: '{km} km run together',
      part: '{part} of the goal',
      partMinime: 'Less than 1% of the goal',
      atteint: 'Goal reached',
      participants: { un: '{n} participant', plusieurs: '{n} participants' },
      sorties: { un: '{n} run counted', plusieurs: '{n} runs counted' },
      detail: '{participants}, {sorties}.',
      calcule: 'Calculated on {date} (Montréal time).',
      seuil: 'The total appears once there are {n} participants. Below that, it would reveal someone’s own distance.',
      aVenir: 'The counter starts on {date}.',
    },
    moi: {
      titre: 'Your participation',
      depuis: 'You have been taking part since {date}.',
      quittee:
        'You have left this challenge. Your kilometres from closed weeks stay in the total; the others have been taken out.',
      distance: 'Your kilometres',
      sorties: 'Runs counted',
      semaines: 'Weeks completed',
      semainesValeur: '{n} of {total}',
      vide: 'No run counts yet. The next one goes into the total as soon as you add it.',
      ajouter: 'Add a run',
      importer: 'Import a file',
      listeTitre: 'Your runs during the challenge',
      comptee: 'Counted',
      sortie: '{km} km, {date}',
      deplacee: 'Run moved outside the challenge dates',
      autres: { un: 'See {n} more run', plusieurs: 'See {n} more runs' },
      notifications: 'Start, completed week, reminder: <lien>choose what you receive</lien>.',
      quitterTitre: 'Leave the challenge',
      quitterTexte:
        'Your kilometres from weeks that are still open will be taken out of the total. You can come back as long as the challenge is not over.',
      quitterBouton: 'Confirm and leave',
    },
    semaines: {
      titre: 'Week by week',
      lead: 'A single run that counts completes the week.',
      numero: 'Week {n}',
      etats: { aVenir: 'Upcoming', enCours: 'Under way', correction: 'Over, can still change', close: 'Closed' },
      groupe: '{km} km together',
      moi: { validee: 'Completed', aValider: 'To complete', nonValidee: 'Not completed' },
      mienne: 'You: {km} km',
    },
    raisons: {
      'hors-periode': 'Run outside the challenge dates.',
      'avant-inscription': 'Run before you joined.',
      sport: 'The rules do not accept this activity.',
      terrain: 'The rules do not accept this surface, or the run does not state one.',
      'saisie-manuelle': 'Entered by hand: this challenge needs a file or a live recording.',
      distance: 'Shorter than the minimum distance.',
      'a-verifier': 'Faster than the world records: check its distance and duration.',
      doublon: 'Already counted: this is the same run, from another source.',
      plafond: 'The limit for that day had already been reached.',
      'semaine-close': 'Added or corrected after its week closed.',
      masquee: 'Hidden by moderation.',
      origine: 'Runs from Strava do not count.',
      'aucune-sortie': 'No run that week.',
    },
    etapes: {
      titre: 'How to take part',
      rejoindre: {
        titre: 'Join the challenge',
        texte:
          'You need a free account and a confirmed email address. You can join partway through, and leave whenever you like.',
      },
      noter: {
        titre: 'Record your runs',
        avecSaisie: 'Import the file from your watch, record the run live, or write it in your log.',
        sansSaisie: 'Import the file from your watch, or record the run live.',
      },
      valider: {
        titre: 'Complete your week',
        texte: 'A single run of at least {km} km is enough. Running more gives no advantage: keep your rest days.',
      },
    },
    description: 'The challenge',
    questions: {
      titre: 'Frequently asked questions',
      prix: {
        q: 'Do I have to pay?',
        r: 'No. Taking part is free. Coaching is a separate offer and has no effect on the challenge.',
      },
      vie: {
        q: 'Who can see my runs?',
        r: 'No one new. The page only shows sums, without names or routes, once there are {n} participants. Your sharing settings do not change.',
      },
      raison: {
        q: 'Why does a run not count?',
        r: 'Once you have joined, this page gives the reason for every run set aside. Correct it in your log if needed: the total updates right away.',
      },
      montre: {
        q: 'Do I need a watch?',
        avecSaisie: 'No. A run entered by hand counts too.',
        sansSaisie: 'No, but a run entered by hand does not count: record it live on your phone.',
      },
      plan: {
        q: 'I follow a training plan: should I run more?',
        r: 'No. Your plan comes first, and the challenge never changes it. One run a week is enough.',
      },
      correction: {
        q: 'What if I correct or delete a run?',
        r: 'The total follows, as long as that run’s week is not closed. A closed week keeps its sum.',
      },
      lots: { q: 'Are there prizes to win?', r: 'No. This challenge has no prizes, no draw and no ranking.' },
      depart: { q: 'Can I leave the challenge?', r: 'Yes, at any time, from this page.' },
    },
    reglement: {
      titre: 'Rules',
      metaTitre: 'Rules: {titre}',
      lead: 'A run follows the version in force on the day it was run. Earlier versions stay available here.',
      version: 'Version {n}, in force from {date}.',
      lien: 'Read every version',
      versionTitre: 'Version {n}',
      etats: { enVigueur: 'In force', aVenir: 'Upcoming', remplacee: 'Replaced' },
      effet: 'In force from {date}.',
      change: 'What changes:',
      retour: 'Back to the challenge',
    },
    espace: {
      titre: 'Group challenge',
      semaine: 'Group challenge, week {n}:',
      mes: 'You have added {km} km.',
      debut: 'This group challenge starts on {date}.',
      ouvrir: 'See the challenge',
      invitation: '“{titre}” is open to every member.',
      decouvrir: 'Discover the challenge',
    },
  },
});
