/**
 * Textes de Mon espace, quatrième partie : « Mon coaching » (page de l'athlète), par langue. Même type dans les deux
 * langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide et que les
 * marques « {nom} » et les balises « <lien> » sont les mêmes. L'avertissement du coaching est versionné à part
 * (lib/domain/consentements.ts), les avis après une décision sont dans lib/domain/coaching.ts, et les réponses des
 * actions dans messages/*.json (« coaching »). Les programmes sont montrés tels que le coach les a écrits. L'espace
 * coach a ses textes dans espace-coach.ts ; l'administration reste en français. Traduction à relire
 * (docs/a-confirmer.md, point 7).
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesCoaching {
  metaTitre: string;
  titre: string;
  lead: string;
  fil: string;
  /** Balise « <lien> » : l'espace coach. */
  roleCoach: string;
  /** Marque « {prix} ». */
  prix: string;
  paiementFerme: string;
  /** Marque « {cycle} ». */
  cycleAbonnement: string;
  suiviApercu: string;
  detailPrix: string;
  messages: string;
  plansTitre: string;
  /** Marques « {min} » et « {max} » : durée d'un plan, en semaines. */
  plansTexte: string;
  propositionsTitre: string;
  aucuneProposition: string;
  /** Marque « {date} ». */
  proposeeLe: string;
  /** Marque « {pseudo} ». */
  coachPropose: string;
  rienPartage: string;
  caseAvertissement: string;
  /** Ce que le coach verra une fois le suivi accepté (#140), dit avant que la personne accepte. */
  ceQueVoitTitre: string;
  ceQueVoit: readonly string[];
  ceQueNeVoitPas: string;
  accepter: string;
  refuser: string;
  coachTitre: string;
  aucunCoach: string;
  suiviActif: string;
  terminer: string;
  programmesTitre: string;
  aucunProgramme: string;
  /** Marques « {pseudo} » et « {date} ». */
  publiePar: string;
}

export const textesCoaching = textesParLangue<TextesCoaching>({
  fr: {
    metaTitre: 'Mon coaching',
    titre: 'Mon coaching',
    lead: `Le coaching est attribué par l’équipe ${MARQUE}. Vous acceptez ou refusez chaque proposition, et vous pouvez mettre fin au suivi à tout moment.`,
    fil: 'Mon coaching',
    roleCoach: 'Vous avez aussi le rôle coach : <lien>ouvrir l’espace coach</lien>.',
    prix: 'Coaching humain : {prix} par mois, avant taxes.',
    paiementFerme: 'Le paiement n’est pas encore ouvert.',
    cycleAbonnement: 'Cycle d’abonnement : {cycle}.',
    suiviApercu: 'Le suivi d’aperçu reste ouvert sans encaissement.',
    detailPrix: 'Voir le détail du prix',
    messages: 'Ouvrir les messages',
    plansTitre: 'Mes plans d’entraînement',
    plansTexte:
      'Créez un plan d’exemple de {min} à {max} semaines, puis ajoutez vos séances à répétitions : chacune se compare à ce que vous avez couru. Les allures se calculent à partir d’une sortie d’au moins 1 km de votre journal.',
    propositionsTitre: 'Propositions',
    aucuneProposition: 'Aucune proposition en attente.',
    proposeeLe: 'Proposée le {date}',
    coachPropose: 'Coach proposé : {pseudo}',
    rienPartage: 'Rien n’est partagé avec ce coach tant que vous n’avez pas accepté.',
    caseAvertissement: 'J’ai lu cet avertissement et je l’accepte.',
    ceQueVoitTitre: 'Ce que votre coach verra',
    ceQueVoit: [
      'Vos sorties : titre, date, distance, durée, allure, dénivelé, effort noté et dessin du tracé (sans positions GPS), sans la fréquence cardiaque ni vos notes personnelles. Les sorties importées de Strava n’y figurent pas.',
      'Vos plans enregistrés.',
      'Vos alertes d’entraînement : charge en hausse, effort élevé plusieurs fois, aucune séance en 7 jours.',
      'La durée moyenne de votre sommeil et vos alertes de santé, seulement si vous avez donné l’accord « récupération ». Une alerte de santé vient de vos bilans, ou d’un mot comme « douleur » dans le ressenti ou les notes d’une sortie : il lit l’alerte, pas votre texte.',
      'Les messages que vous échangez avec lui.',
    ],
    ceQueNeVoitPas:
      'Il ne voit ni votre adresse courriel, ni vos positions, ni le détail de vos bilans. Vous pouvez arrêter le suivi quand vous voulez.',
    accepter: 'Accepter',
    refuser: 'Refuser',
    coachTitre: 'Mon coach',
    aucunCoach: 'Aucun coach rattaché pour l’instant.',
    suiviActif: 'Suivi actif',
    terminer: 'Mettre fin au suivi',
    programmesTitre: 'Programmes publiés',
    aucunProgramme: 'Aucun programme publié pour l’instant.',
    publiePar: 'Par {pseudo} · publié le {date}',
  },
  en: {
    metaTitre: 'My coaching',
    titre: 'My coaching',
    lead: `Coaching is assigned by the ${MARQUE} team. You accept or decline each proposal, and you can end the coaching at any time.`,
    fil: 'My coaching',
    roleCoach: 'You also have the coach role: <lien>open the coach area</lien>.',
    prix: 'Human coaching: {prix} per month, before tax.',
    paiementFerme: 'Payment is not open yet.',
    cycleAbonnement: 'Subscription cycle: {cycle}.',
    suiviApercu: 'Preview coaching stays open without a charge.',
    detailPrix: 'See the price details',
    messages: 'Open messages',
    plansTitre: 'My training plans',
    plansTexte:
      'Create a sample plan of {min} to {max} weeks, then add your interval sessions: each one is compared with what you ran. Paces are calculated from a run of at least 1 km in your log.',
    propositionsTitre: 'Proposals',
    aucuneProposition: 'No pending proposal.',
    proposeeLe: 'Proposed on {date}',
    coachPropose: 'Proposed coach: {pseudo}',
    rienPartage: 'Nothing is shared with this coach until you accept.',
    caseAvertissement: 'I have read this notice and I accept it.',
    ceQueVoitTitre: 'What your coach will see',
    ceQueVoit: [
      'Your runs: title, date, distance, duration, pace, elevation, logged effort and the route drawing (without GPS positions), without heart rate or your personal notes. Runs imported from Strava are not included.',
      'Your saved plans.',
      'Your training alerts: rising load, repeated high effort, no session in 7 days.',
      'Your average sleep duration and your health alerts, only if you gave the “recovery” consent. A health alert comes from your check-ins, or from a French word such as “douleur” (pain) in the notes of a run: they read the alert, not your text.',
      'The messages you exchange with them.',
    ],
    ceQueNeVoitPas:
      'They do not see your email address, your positions or the details of your check-ins. You can end the follow-up at any time.',
    accepter: 'Accept',
    refuser: 'Decline',
    coachTitre: 'My coach',
    aucunCoach: 'No coach assigned yet.',
    suiviActif: 'Active coaching',
    terminer: 'End the coaching',
    programmesTitre: 'Published programs',
    aucunProgramme: 'No published program yet.',
    publiePar: 'By {pseudo} · published on {date}',
  },
});
