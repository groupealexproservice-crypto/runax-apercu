/**
 * Textes du générateur de plan d'exemple (/entrainement/plans) et de l'affichage d'un plan, par langue. Même type dans
 * les deux langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide, que les
 * marques « {nom} » et les balises des liens (« <connexion> ») sont les mêmes. Les bornes viennent du code
 * (LIMITES_PLAN). Le français reprend mot pour mot les textes d'avant la traduction. Un plan reste un exemple, « à
 * valider par un entraîneur », dans les deux langues ; aucune allure cible n'est calculée. Traduction à relire
 * (docs/a-confirmer.md, point 7).
 */
import { textesParLangue } from '@/lib/i18n/typographie';

const fr = {
  metaTitre: "Créer un plan d'entraînement (exemple)",
  description:
    "Générateur de plan d'exemple en trois étapes. Chaque plan doit être validé par un entraîneur avant usage.",
  kicker: "S'entraîner",
  titre: 'Créer un plan (exemple)',
  lead: "Trois étapes pour obtenir une structure de plan. Un plan d'exemple n'est pas un plan personnalisé : il doit être validé par un entraîneur. Si vous êtes connecté, vous pouvez le garder dans Mon espace.",
  fil: { entrainement: "S'entraîner", page: 'Créer un plan' },
  etapes: { legende: 'Étapes du plan', objectif: 'Objectif', disponibilites: 'Disponibilités', plan: 'Plan' },
  discipline: 'Discipline',
  disciplines: { piste: 'Piste', route: 'Route', trail: 'Trail' },
  objectif: 'Objectif',
  niveau: 'Niveau',
  niveaux: { debutant: 'Débutant', intermediaire: 'Intermédiaire', avance: 'Avancé' },
  continuer: 'Continuer',
  semaines: 'Durée du plan (semaines, de {min} à {max})',
  jours: 'Jours disponibles ({min} à {max})',
  sortieLongue: 'Jour de la sortie longue',
  dureeDepart: 'Durée visée pour la première semaine (minutes)',
  precedent: 'Précédent',
  generer: "Générer le plan d'exemple",
  modifierParametres: 'Modifier les paramètres',
  recommencer: 'Recommencer',
  enregistrement: {
    connexion: '<connexion>Connectez-vous</connexion> pour garder ce plan dans Mon espace.',
    enregistrer: 'Enregistrer dans Mon espace',
    enregistrerModifications: 'Enregistrer les modifications',
    validation: 'Je valide cette modification du plan. Le nouveau contenu remplace l’ancien.',
    voirPlans: 'Voir mes plans',
  },
  journal: {
    titre: 'Votre journal',
    avecCourses: '{minutes} min de course et {km} km sur les 7 derniers jours, lus dans votre journal.',
    sansCourse: 'Aucune course sur les 7 derniers jours. La durée de départ reste celle du formulaire.',
    depuisProfil:
      'Aucun volume récent au journal : la durée de départ reprend les {minutes} min déclarées dans votre profil.',
    exemple: 'Ces chiffres préremplissent un plan d’exemple. Ils ne remplacent pas un entraîneur.',
  },
  affichage: {
    badge: 'Exemple : à valider par un entraîneur avant usage',
    intro:
      'Structure générée à partir de vos réponses. Elle ne contient aucune allure cible et ne tient pas compte de votre historique médical.',
    semaine: 'Semaine {n}',
    allegee: 'allégée',
    phase: 'Phase : {phase} · volume total {duree} min',
    phases: { base: 'base', developpement: 'développement', affutage: 'affûtage' },
    /** Jour et titre d'une séance, puis sa durée : « Dimanche : Sortie longue · 21 min ». */
    seance: '{jour} : {titre}',
    duree: '{duree} min',
  },
};

export type TextesPlans = typeof fr;

const en: TextesPlans = {
  metaTitre: 'Create a training plan (sample)',
  description: 'Three-step sample plan generator. Every plan must be approved by a coach before use.',
  kicker: 'Train',
  titre: 'Create a plan (sample)',
  lead: 'Three steps to get a plan structure. A sample plan is not a personalized plan: it must be approved by a coach. If you are signed in, you can keep it in My space.',
  fil: { entrainement: 'Train', page: 'Create a plan' },
  etapes: { legende: 'Plan steps', objectif: 'Goal', disponibilites: 'Availability', plan: 'Plan' },
  discipline: 'Discipline',
  disciplines: { piste: 'Track', route: 'Road', trail: 'Trail' },
  objectif: 'Goal',
  niveau: 'Level',
  niveaux: { debutant: 'Beginner', intermediaire: 'Intermediate', avance: 'Advanced' },
  continuer: 'Continue',
  semaines: 'Plan length (weeks, from {min} to {max})',
  jours: 'Available days ({min} to {max})',
  sortieLongue: 'Long run day',
  dureeDepart: 'Target duration for the first week (minutes)',
  precedent: 'Back',
  generer: 'Generate the sample plan',
  modifierParametres: 'Change the settings',
  recommencer: 'Start over',
  enregistrement: {
    connexion: '<connexion>Sign in</connexion> to keep this plan in My space.',
    enregistrer: 'Save to My space',
    enregistrerModifications: 'Save changes',
    validation: 'I confirm this change to the plan. The new content replaces the old one.',
    voirPlans: 'View my plans',
  },
  journal: {
    titre: 'Your log',
    avecCourses: '{minutes} min of running and {km} km over the last 7 days, read from your log.',
    sansCourse: 'No run over the last 7 days. The starting duration stays the one in the form.',
    depuisProfil: 'No recent volume in the log: the starting duration uses the {minutes} min declared in your profile.',
    exemple: 'These figures prefill a sample plan. They do not replace a coach.',
  },
  affichage: {
    badge: 'Sample: to be approved by a coach before use',
    intro:
      'Structure generated from your answers. It contains no target pace and does not take your medical history into account.',
    semaine: 'Week {n}',
    allegee: 'lighter',
    phase: 'Phase: {phase} · total volume {duree} min',
    phases: { base: 'base', developpement: 'build', affutage: 'taper' },
    seance: '{jour}: {titre}',
    duree: '{duree} min',
  },
};

export const textesPlans = textesParLangue<TextesPlans>({ fr, en });
