/**
 * Textes de Mon espace, quatrième partie : « Mon coaching » (page de l'athlète), par langue. Même type dans les deux
 * langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide, que les marques
 * « {nom} » et les balises « <lien> » sont les mêmes et que le français reprend mot pour mot les textes d'avant la
 * traduction. L'avertissement du coaching est versionné à part (lib/domain/consentements.ts), les avis après une
 * décision sont dans lib/domain/coaching.ts, et les réponses des actions dans messages/*.json (« coaching »). Les
 * programmes sont montrés tels que le coach les a écrits. L'espace coach a ses textes dans espace-coach.ts ;
 * l'administration reste en français. Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { Locale } from '@/lib/i18n/locales';

interface TextesCoaching {
  metaTitre: string;
  titre: string;
  lead: string;
  fil: string;
  /** Balise « <lien> » : l'espace coach. */
  roleCoach: string;
  propositionsTitre: string;
  aucuneProposition: string;
  /** Marque « {date} ». */
  proposeeLe: string;
  /** Marque « {pseudo} ». */
  coachPropose: string;
  rienPartage: string;
  caseAvertissement: string;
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

export const textesCoaching: Record<Locale, TextesCoaching> = {
  fr: {
    metaTitre: 'Mon coaching',
    titre: 'Mon coaching',
    lead: 'Le coaching est attribué par l’équipe RUNAX. Vous acceptez ou refusez chaque proposition, et vous pouvez mettre fin au suivi à tout moment.',
    fil: 'Mon coaching',
    roleCoach: 'Vous avez aussi le rôle coach : <lien>ouvrir l’espace coach</lien>.',
    propositionsTitre: 'Propositions',
    aucuneProposition: 'Aucune proposition en attente.',
    proposeeLe: 'Proposée le {date}',
    coachPropose: 'Coach proposé : {pseudo}',
    rienPartage: 'Rien n’est partagé avec ce coach tant que vous n’avez pas accepté.',
    caseAvertissement: 'J’ai lu cet avertissement et je l’accepte.',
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
    lead: 'Coaching is assigned by the RUNAX team. You accept or decline each proposal, and you can end the coaching at any time.',
    fil: 'My coaching',
    roleCoach: 'You also have the coach role: <lien>open the coach area</lien>.',
    propositionsTitre: 'Proposals',
    aucuneProposition: 'No pending proposal.',
    proposeeLe: 'Proposed on {date}',
    coachPropose: 'Proposed coach: {pseudo}',
    rienPartage: 'Nothing is shared with this coach until you accept.',
    caseAvertissement: 'I have read this notice and I accept it.',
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
};
