/**
 * Rôle coach sans paiement : règles pures, sans accès aux données ni à l'horloge.
 *
 * - Le rôle est accordé par l'équipe, jamais à l'inscription.
 * - L'équipe rattache une athlète à un coach. L'affectation n'est active qu'après l'accord de l'athlète.
 * - Un programme n'est visible de l'athlète que publié, pendant une affectation active.
 * - Ce que voit le coach pendant le suivi est écrit une fois, dans la liste lue avant d'accepter (« ceQueVoit »,
 *   lib/i18n/textes/coaching.ts). La fréquence cardiaque et la position n'entrent pas dans cet espace.
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { echec, nettoyerTexte, reussi, type Resultat } from './validation';

export const STATUTS_AFFECTATION = ['proposee', 'active', 'refusee', 'terminee'] as const;
export type StatutAffectation = (typeof STATUTS_AFFECTATION)[number];

export const STATUTS_PROGRAMME = ['brouillon', 'publie', 'archive'] as const;
export type StatutProgramme = (typeof STATUTS_PROGRAMME)[number];

export const TITRE_PROGRAMME_MIN = 3;
export const TITRE_PROGRAMME_MAX = 120;
export const CONTENU_PROGRAMME_MIN = 10;
export const CONTENU_PROGRAMME_MAX = 4000;

/** Statuts et boutons, par langue. Traduction à relire (docs/a-confirmer.md, point 7). */
const LIBELLES_AFFECTATION: Record<Locale, Record<StatutAffectation, string>> = {
  fr: {
    proposee: 'En attente de l’accord',
    active: 'Active',
    refusee: 'Refusée par l’athlète',
    terminee: 'Terminée',
  },
  en: {
    proposee: 'Awaiting acceptance',
    active: 'Active',
    refusee: 'Declined by the athlete',
    terminee: 'Ended',
  },
};

const LIBELLES_PROGRAMME: Record<Locale, Record<StatutProgramme, string>> = {
  fr: { brouillon: 'Brouillon', publie: 'Publié', archive: 'Archivé' },
  en: { brouillon: 'Draft', publie: 'Published', archive: 'Archived' },
};

/** Libellé du bouton qui fait passer un programme dans ce statut. */
const ACTIONS_PROGRAMME: Record<Locale, Record<StatutProgramme, string>> = {
  fr: { brouillon: 'Repasser en brouillon', publie: 'Publier', archive: 'Archiver' },
  en: { brouillon: 'Move back to draft', publie: 'Publish', archive: 'Archive' },
};

// La langue, celle de la page, n'a pas de valeur par défaut : un appel qui l'oublie ne compile pas.
export function libelleStatutAffectation(statut: StatutAffectation, langue: Locale): string {
  return LIBELLES_AFFECTATION[langue][statut];
}

export function libelleStatutProgramme(statut: StatutProgramme, langue: Locale): string {
  return LIBELLES_PROGRAMME[langue][statut];
}

export function libelleActionProgramme(statut: StatutProgramme, langue: Locale): string {
  return ACTIONS_PROGRAMME[langue][statut];
}

export function estStatutProgramme(valeur: string): valeur is StatutProgramme {
  return (STATUTS_PROGRAMME as readonly string[]).includes(valeur);
}

/** Les statuts vers lesquels le coach peut faire passer un programme : tous, sauf le sien. */
export function statutsAccessibles(statut: StatutProgramme): StatutProgramme[] {
  return STATUTS_PROGRAMME.filter((s) => s !== statut);
}

/** Une affectation qui n'est pas terminée : proposée (en attente de l'athlète) ou active. */
export function affectationOuverte(statut: StatutAffectation): boolean {
  return statut === 'proposee' || statut === 'active';
}

/** Un programme n'est visible de l'athlète que publié, et seulement pendant une affectation active. */
export function programmeVisible(
  programme: { statut: StatutProgramme },
  affectation: { statut: StatutAffectation } | null,
): boolean {
  return programme.statut === 'publie' && affectation?.statut === 'active';
}

/** Titre et texte d'un programme ; leurs refus (messages/*.json, « coaching.program ») dans la langue demandée. */
export function validerTitreProgramme(brut: string, langue: Locale = defaultLocale): Resultat<string> {
  const t = getT(langue);
  const titre = nettoyerTexte(brut);
  if (titre.length < TITRE_PROGRAMME_MIN) {
    return echec([{ champ: 'titre', message: t('coaching.program.titleTooShort', { min: TITRE_PROGRAMME_MIN }) }]);
  }
  if (titre.length > TITRE_PROGRAMME_MAX) {
    return echec([{ champ: 'titre', message: t('coaching.program.titleTooLong', { max: TITRE_PROGRAMME_MAX }) }]);
  }
  return reussi(titre);
}

export function validerContenuProgramme(brut: string, langue: Locale = defaultLocale): Resultat<string> {
  const t = getT(langue);
  const contenu = nettoyerTexte(brut, true);
  if (contenu.length < CONTENU_PROGRAMME_MIN) {
    return echec([
      { champ: 'contenu', message: t('coaching.program.contentTooShort', { min: CONTENU_PROGRAMME_MIN }) },
    ]);
  }
  if (contenu.length > CONTENU_PROGRAMME_MAX) {
    return echec([{ champ: 'contenu', message: t('coaching.program.contentTooLong', { max: CONTENU_PROGRAMME_MAX }) }]);
  }
  return reussi(contenu);
}

/**
 * Avis affiché sur la page après une décision dont le bouton disparaît de la page. Le code de l'adresse ne fait que
 * choisir une entrée de cette liste fixe : une adresse ne peut donc pas afficher un texte qui n'existe pas ici.
 */
export const AVIS_COACHING = {
  'role-retire': 'Rôle coach retiré. Ses affectations sont terminées et ses programmes publiés sont archivés.',
  'affectation-terminee': 'Affectation terminée. Les programmes publiés pour l’athlète sont archivés.',
  'proposition-acceptee': 'Coaching accepté. Votre coach peut maintenant rédiger pour vous.',
  'proposition-refusee': 'Proposition refusée. Ce coach ne voit rien de vous.',
  'suivi-termine': 'Suivi terminé. Les programmes publiés ne vous sont plus visibles.',
  'programme-brouillon': 'Programme repassé en brouillon. L’athlète ne le voit plus.',
  'programme-publie': 'Programme publié. L’athlète le voit pendant que le suivi est actif.',
  'programme-archive': 'Programme archivé. L’athlète ne le voit plus.',
  'alerte-validee': 'Alerte validée. L’athlète reçoit un message qui la cite. Aucun programme n’a changé.',
  'alerte-ignoree': 'Alerte ignorée. L’athlète ne reçoit rien.',
} as const;

export type CodeAvisCoaching = keyof typeof AVIS_COACHING;

/**
 * Les mêmes avis en anglais, pour « Mon coaching » et l'espace coach. L'administration reste en français : ses avis sont
 * traduits aussi, pour qu'aucun code n'affiche du français sur une page anglaise.
 */
export const AVIS_COACHING_EN: Readonly<Record<CodeAvisCoaching, string>> = {
  'role-retire': 'Coach role removed. The assignments of this coach are ended and the published programs are archived.',
  'affectation-terminee': 'Assignment ended. The programs published for this athlete are archived.',
  'proposition-acceptee': 'Coaching accepted. Your coach can now write for you.',
  'proposition-refusee': 'Proposal declined. This coach sees nothing about you.',
  'suivi-termine': 'Coaching ended. The published programs are no longer visible to you.',
  'programme-brouillon': 'Program moved back to draft. The athlete no longer sees it.',
  'programme-publie': 'Program published. The athlete sees it while the coaching is active.',
  'programme-archive': 'Program archived. The athlete no longer sees it.',
  'alerte-validee': 'Alert confirmed. The athlete gets a message that quotes it. No program has changed.',
  'alerte-ignoree': 'Alert ignored. The athlete gets nothing.',
};

/**
 * Texte de l'avis pour le code d'une adresse, dans la langue demandée (français par défaut), ou null si le code est
 * absent, inconnu ou répété.
 */
export function avisCoaching(code: unknown, langue: Locale = defaultLocale): string | null {
  if (typeof code !== 'string' || !Object.hasOwn(AVIS_COACHING, code)) return null;
  return (langue === 'en' ? AVIS_COACHING_EN : AVIS_COACHING)[code as CodeAvisCoaching];
}
