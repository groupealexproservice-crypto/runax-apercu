/**
 * Modération motivée (conformité, C2) : règles de la communauté, décision de l'équipe, contestation par l'auteur du
 * contenu et statut visible de la personne qui a signalé. Fonctions pures : aucune lecture de l'horloge.
 *
 * Repères suivis, à relire par un juriste (docs/a-confirmer.md) :
 * - Règlement européen sur les services numériques (DSA), art. 16 : la personne qui signale est informée de la suite ;
 * - art. 17 : l'auteur reçoit un exposé des motifs (mesure prise, faits, règle appliquée, décision humaine sans outil
 *   automatisé, voie de contestation) ;
 * - art. 20 : contestation possible pendant au moins six mois. Les micro et petites entreprises en sont dispensées
 *   (art. 19), mais le site l'offre quand même.
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { echec, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';

/**
 * Règles de la communauté. Elles sont publiées dans les conditions d'utilisation (lib/contenu/runax.ts) et une
 * décision de retrait cite toujours l'une d'elles.
 */
export const REGLES_COMMUNAUTE = [
  {
    id: 'respect',
    libelle: 'Respect des personnes',
    description: 'Pas d’insulte, de propos haineux ou discriminatoires, ni de contenu sexuel ou violent.',
  },
  {
    id: 'harcelement',
    libelle: 'Ni harcèlement ni menace',
    description: 'Pas de harcèlement, d’intimidation ni de menace envers une personne, membre ou non.',
  },
  {
    id: 'vie-privee',
    libelle: 'Vie privée d’autrui',
    description:
      'Pas de renseignements personnels d’une autre personne (adresse, téléphone, photo, position) publiés sans son accord.',
  },
  {
    id: 'spam',
    libelle: 'Ni spam ni publicité',
    description: 'Pas de messages répétés, de liens commerciaux ni de promotion non sollicitée.',
  },
  {
    id: 'securite',
    libelle: 'Santé et sécurité',
    description: 'Pas d’incitation au dopage ni à une pratique qui met en danger la santé ou la sécurité.',
  },
  {
    id: 'illegal',
    libelle: 'Contenu illégal',
    description: 'Pas de contenu contraire à la loi, par exemple une contrefaçon ou une incitation à une infraction.',
  },
] as const;

export type RegleCommunaute = (typeof REGLES_COMMUNAUTE)[number]['id'];

/**
 * Les mêmes règles en anglais, pour les conditions d'utilisation publiées en anglais (lib/contenu/legal-en.ts), le
 * brouillon anglais (docs/juridique/terms-of-use.en.md, mot pour mot) et la page Modération de Mon espace. Une entrée
 * par règle, vérifiée au typage. La description commence par une minuscule : dans les conditions, elle suit le libellé et
 * deux-points. Traduction à relire avec les conditions anglaises (docs/a-confirmer.md).
 */
export const REGLES_COMMUNAUTE_EN: Readonly<Record<RegleCommunaute, { libelle: string; description: string }>> = {
  respect: {
    libelle: 'Respect for people',
    description: 'no insults, hateful or discriminatory remarks, and no sexual or violent content.',
  },
  harcelement: {
    libelle: 'No harassment or threats',
    description: 'no harassment, intimidation or threats towards anyone, member or not.',
  },
  'vie-privee': {
    libelle: "Other people's privacy",
    description:
      'no personal information about another person (address, phone number, photo, location) published without their consent.',
  },
  spam: {
    libelle: 'No spam or advertising',
    description: 'no repeated messages, commercial links or unsolicited promotion.',
  },
  securite: {
    libelle: 'Health and safety',
    description: 'no encouragement of doping or of practices that endanger health or safety.',
  },
  illegal: {
    libelle: 'Illegal content',
    description: 'no content contrary to the law, for example counterfeiting or incitement to commit an offence.',
  },
};

export const IDS_REGLES: readonly RegleCommunaute[] = REGLES_COMMUNAUTE.map((r) => r.id);

export const EXPLICATION_MIN = 10;
export const EXPLICATION_MAX = 1000;
export const CONTESTATION_MIN = 10;
export const CONTESTATION_MAX = 2000;
export const REPONSE_MIN = 10;
export const REPONSE_MAX = 1000;

/** Délai pour contester, compté depuis la décision : six mois au moins (DSA, art. 20). */
export const DELAI_CONTESTATION_JOURS = 183;

/** Une décision masque le contenu tant qu'elle est « en vigueur » ; « levee » quand le contenu est rétabli. */
export const ETATS_DECISION = ['en-vigueur', 'levee'] as const;
export type EtatDecision = (typeof ETATS_DECISION)[number];

export const STATUTS_CONTESTATION = ['aucune', 'ouverte', 'acceptee', 'rejetee'] as const;
export type StatutContestation = (typeof STATUTS_CONTESTATION)[number];

/**
 * Ce qu'une décision vise : une sortie ou un commentaire, qu'elle masque, ou un profil (« membre »), dont elle remplace
 * le pseudo ou retire la présentation (mesures ci-dessous).
 */
export const TYPES_CIBLE_DECISION = [
  'sortie',
  'commentaire',
  'membre',
  'club',
  'challenge',
  'evenement',
  'publication',
] as const;
export type TypeCibleDecision = (typeof TYPES_CIBLE_DECISION)[number];

/**
 * Mesures sur un profil signalé. Le profil reste en ligne : seul ce qui enfreint une règle est retiré, et la personne
 * peut choisir aussitôt un autre pseudo ou une autre présentation (Mon espace › Profil). La suspension d'un compte est
 * une autre décision, qui reste à prendre par l'exploitant (docs/mise-en-ligne.md).
 */
export interface MesuresProfil {
  /** Remplacer le pseudo par un pseudo neutre attribué par le serveur. */
  pseudo: boolean;
  /** Retirer la présentation du profil. */
  presentation: boolean;
}

/** Pseudo neutre attribué à la place d'un pseudo retiré : « membre- » suivi de 6 chiffres hexadécimaux. */
export const PREFIXE_PSEUDO_NEUTRE = 'membre-';
export const PSEUDO_NEUTRE_REGLE = /^membre-[0-9a-f]{6}$/;

/** Pseudo neutre formé à partir de 3 octets tirés au hasard par le serveur. Il respecte la règle des pseudos. */
export function pseudoNeutre(octets: Uint8Array): string {
  return PREFIXE_PSEUDO_NEUTRE + [...octets.slice(0, 3)].map((o) => o.toString(16).padStart(2, '0')).join('');
}

/** Au moins une mesure, et chacune applicable au profil tel qu'il est : on ne retire pas une présentation vide. */
export function validerMesuresProfil(mesures: MesuresProfil, biographie: string): Resultat<MesuresProfil> {
  if (!mesures.pseudo && !mesures.presentation) {
    return echec([
      { champ: 'mesures', message: 'Choisissez au moins une mesure : remplacer le pseudo ou retirer la présentation.' },
    ]);
  }
  if (mesures.presentation && biographie === '') {
    return echec([{ champ: 'mesures', message: 'Ce profil n’a pas de présentation à retirer.' }]);
  }
  return reussi({ pseudo: mesures.pseudo, presentation: mesures.presentation });
}

/** Textes de l'avis des mesures sur un profil, par langue (traduction à relire : docs/a-confirmer.md, point 7). */
const AVIS_MESURES: Record<
  Locale,
  { deux: string; pseudo: string; presentation: string; phrase: string; pseudoRetire: string }
> = {
  fr: {
    deux: 'remplacé votre pseudo par un pseudo neutre et retiré votre présentation',
    pseudo: 'remplacé votre pseudo par un pseudo neutre',
    presentation: 'retiré votre présentation',
    phrase:
      `L’équipe ${MARQUE} a {fait}, après un signalement. Vous pouvez choisir un autre pseudo ou écrire une autre ` +
      'présentation, dans le respect des règles de la communauté',
    pseudoRetire: ' ; le pseudo retiré ne peut pas être repris.',
  },
  en: {
    deux: 'replaced your username with a neutral username and removed your bio',
    pseudo: 'replaced your username with a neutral username',
    presentation: 'removed your bio',
    phrase:
      `The ${MARQUE} team {fait}, following a report. You can choose another username or write another bio, in line ` +
      'with the community rules',
    pseudoRetire: '; the removed username cannot be used again.',
  },
};

/**
 * Avis montré dans Mon espace › Profil tant qu'une mesure est en vigueur, dans la langue de la page. La langue n'a pas
 * de valeur par défaut : un appel qui l'oublie ne compile pas (aucun parcours anglais ne passe par une mesure). Il ne
 * parle du pseudo retiré que si le pseudo a été remplacé : une présentation retirée seule ne rend aucun pseudo
 * indisponible.
 */
export function avisMesuresProfil(
  mesures: { pseudoRemplace: boolean; presentationRetiree: boolean },
  langue: Locale,
): string {
  const t = AVIS_MESURES[langue];
  const fait =
    mesures.pseudoRemplace && mesures.presentationRetiree ? t.deux : mesures.pseudoRemplace ? t.pseudo : t.presentation;
  return remplir(t.phrase, { fait }) + (mesures.pseudoRemplace ? t.pseudoRetire : '.');
}

/** Phrase de l'exposé des motifs sur la façon dont la décision a été prise, par langue. */
export const DECISION_HUMAINE: Readonly<Record<Locale, string>> = {
  fr: `Décision prise par une personne de l’équipe ${MARQUE}, sans outil automatisé.`,
  en: `Decision made by a person on the ${MARQUE} team, without any automated tool.`,
};

export function estRegle(id: string): id is RegleCommunaute {
  return (IDS_REGLES as readonly string[]).includes(id);
}

const REGLE_INCONNUE: Readonly<Record<Locale, string>> = { fr: 'Règle inconnue', en: 'Unknown rule' };

function regleDe(id: string, langue: Locale): { libelle: string; description: string } | null {
  const regle = REGLES_COMMUNAUTE.find((r) => r.id === id);
  if (!regle) return null;
  return langue === 'en' ? REGLES_COMMUNAUTE_EN[regle.id] : regle;
}

/** Nom d'une règle dans la langue de la page. La langue n'a pas de valeur par défaut : un oubli ne compile pas. */
export function libelleRegle(id: string, langue: Locale): string {
  return regleDe(id, langue)?.libelle ?? REGLE_INCONNUE[langue];
}

/** Description d'une règle, en phrase complète : majuscule au début, dans les deux langues. */
export function descriptionRegle(id: string, langue: Locale): string {
  const description = regleDe(id, langue)?.description ?? '';
  return description.charAt(0).toUpperCase() + description.slice(1);
}

function longueur(texte: string): number {
  return [...texte].length;
}

/** Texte libre borné : nettoyé, au moins `min` et au plus `max` caractères. */
function texteBorne(
  brut: string,
  champ: string,
  min: number,
  max: number,
  messages: { vide: string; court: string; long: string },
): Resultat<string> {
  const texte = nettoyerTexte(brut, true);
  if (texte.length === 0) return echec([{ champ, message: messages.vide }]);
  if (longueur(texte) < min) return echec([{ champ, message: messages.court }]);
  if (longueur(texte) > max) return echec([{ champ, message: messages.long }]);
  return reussi(texte);
}

/** Texte de l'équipe trop long. L'administration est en français. */
function tropLong(max: number): string {
  return `Ce texte ne doit pas dépasser ${max} caractères.`;
}

/** Décision de retrait : la règle enfreinte et l'explication écrite pour l'auteur du contenu. */
export function validerDecision(
  regle: string,
  explication: string,
): Resultat<{ regle: RegleCommunaute; explication: string }> {
  const erreurs: ErreurChamp[] = [];
  if (!estRegle(regle)) erreurs.push({ champ: 'regle', message: 'Choisissez la règle enfreinte.' });
  const texte = texteBorne(explication, 'explication', EXPLICATION_MIN, EXPLICATION_MAX, {
    vide: 'Expliquez la décision à l’auteur : ce qui pose problème dans ce contenu.',
    court: `L’explication doit compter au moins ${EXPLICATION_MIN} caractères.`,
    long: tropLong(EXPLICATION_MAX),
  });
  if (!texte.ok) erreurs.push(...texte.erreurs);
  if (erreurs.length > 0 || !texte.ok || !estRegle(regle)) return echec(erreurs);
  return reussi({ regle, explication: texte.valeur });
}

/** Texte d'une contestation ; ses refus (messages/*.json, « moderation ») sont rendus dans la langue demandée. */
export function validerContestation(brut: string, langue: Locale = defaultLocale): Resultat<string> {
  const t = getT(langue);
  return texteBorne(brut, 'texte', CONTESTATION_MIN, CONTESTATION_MAX, {
    vide: t('moderation.errors.missing'),
    court: t('moderation.errors.tooShort', { min: CONTESTATION_MIN }),
    long: t('moderation.errors.tooLong', { max: CONTESTATION_MAX }),
  });
}

export function validerReponse(brut: string): Resultat<string> {
  return texteBorne(brut, 'reponse', REPONSE_MIN, REPONSE_MAX, {
    vide: 'Écrivez la réponse destinée à l’auteur.',
    court: `La réponse doit compter au moins ${REPONSE_MIN} caractères.`,
    long: tropLong(REPONSE_MAX),
  });
}

/** Dernier instant pour contester (ISO 8601 UTC). */
export function finDelaiContestation(decideLe: string): string {
  return new Date(Date.parse(decideLe) + DELAI_CONTESTATION_JOURS * 24 * 60 * 60 * 1000).toISOString();
}

export interface DecisionContestable {
  etat: EtatDecision;
  contestation: StatutContestation;
  decideLe: string;
}

/** Une décision se conteste une fois, tant qu'elle est en vigueur et dans le délai. */
export function peutContester(decision: DecisionContestable, maintenant: Date): boolean {
  return (
    decision.etat === 'en-vigueur' &&
    decision.contestation === 'aucune' &&
    maintenant.getTime() <= Date.parse(finDelaiContestation(decision.decideLe))
  );
}

export type StatutSignalement = 'ouvert' | 'traite' | 'classe';

/** États d'un signalement pour la personne qui l'a envoyé, par langue. */
const ETATS_SIGNALEMENT: Readonly<
  Record<
    Locale,
    {
      examen: string;
      contenuSupprime: string;
      compteSupprime: string;
      retire: string;
      retabli: string;
      mesure: string;
      mesureLevee: string;
      classe: string;
    }
  >
> = {
  fr: {
    examen: 'En cours d’examen',
    contenuSupprime: 'Contenu supprimé depuis le signalement',
    compteSupprime: 'Compte supprimé depuis le signalement',
    retire: 'Contenu retiré par l’équipe',
    retabli: 'Contenu retiré, puis rétabli après réexamen',
    mesure: 'Mesure prise sur le profil par l’équipe',
    mesureLevee: 'Mesure prise sur le profil, puis levée après réexamen',
    classe: 'Examiné : aucun retrait',
  },
  en: {
    examen: 'Under review',
    contenuSupprime: 'Content deleted since the report',
    compteSupprime: 'Account deleted since the report',
    retire: 'Content removed by the team',
    retabli: 'Content removed, then restored after re-examination',
    mesure: 'Measure taken on the profile by the team',
    mesureLevee: 'Measure taken on the profile, then lifted after re-examination',
    classe: 'Reviewed: no removal',
  },
};

/**
 * Ce que voit la personne qui a signalé : l'état de son signalement, sans rien sur l'auteur ni sur la décision
 * adressée à l'auteur. `retraitLeve` : le contenu retiré a été rétabli depuis (contestation acceptée ou réexamen).
 * Pour un profil (`profil`), elle apprend qu'une mesure a été prise, sans savoir laquelle. La langue, celle de la page,
 * n'a pas de valeur par défaut : un appel qui l'oublie ne compile pas.
 */
export function statutPourSignaleur(
  signalement: { statut: StatutSignalement; cibleSupprimee: boolean; retraitLeve?: boolean; profil?: boolean },
  langue: Locale,
): string {
  const { statut, cibleSupprimee, retraitLeve = false, profil = false } = signalement;
  const t = ETATS_SIGNALEMENT[langue];
  if (statut === 'ouvert') {
    if (!cibleSupprimee) return t.examen;
    return profil ? t.compteSupprime : t.contenuSupprime;
  }
  if (statut === 'traite') {
    const leve = retraitLeve && !cibleSupprimee;
    if (profil) return leve ? t.mesureLevee : t.mesure;
    return leve ? t.retabli : t.retire;
  }
  return t.classe;
}

/** États d'une contestation, par langue, pour la personne qui l'a envoyée. */
export const LIBELLES_CONTESTATION: Readonly<Record<Locale, Readonly<Record<StatutContestation, string>>>> = {
  fr: {
    aucune: 'Pas de contestation',
    ouverte: 'Contestation en cours d’examen',
    acceptee: 'Contestation acceptée : décision levée',
    rejetee: 'Contestation examinée : décision maintenue',
  },
  en: {
    aucune: 'No appeal',
    ouverte: 'Appeal under review',
    acceptee: 'Appeal accepted: decision lifted',
    rejetee: 'Appeal reviewed: decision maintained',
  },
};
