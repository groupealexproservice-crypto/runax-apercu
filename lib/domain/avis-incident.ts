/**
 * Avis aux personnes touchées par un incident de confidentialité (docs/procedures/incidents-confidentialite.md,
 * section 3.4). L'équipe écrit le texte une fois, en français et en anglais ; chaque compte avisé le reçoit dans la
 * langue de ses courriels.
 *
 * Les rubriques suivent ce que la loi demande dans l'avis à la personne : Loi 25 (Règlement sur les incidents de
 * confidentialité, art. 5 : renseignements visés, circonstances, date ou période, mesures prises, mesures que la
 * personne peut prendre, coordonnées pour se renseigner) et RGPD (art. 34, qui renvoie à l'art. 33.3 b à d :
 * conséquences probables, mesures, point de contact). Les coordonnées ne s'écrivent pas : le gabarit les tire de la
 * configuration (responsable de la protection des renseignements personnels, sinon l'adresse de contact).
 */
import { normaliserCourriel, normaliserPseudo } from './comptes';
import { echec, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';
import { MARQUE } from '@/lib/ecosysteme/marque';

export const RUBRIQUES_AVIS = [
  'circonstances',
  'periode',
  'renseignements',
  'consequences',
  'mesures',
  'conseils',
] as const;
export type RubriqueAvis = (typeof RUBRIQUES_AVIS)[number];

/** Texte d'un avis dans une langue : une valeur par rubrique. */
export type TexteAvis = Record<RubriqueAvis, string>;

export const LANGUES_AVIS = ['fr', 'en'] as const;
export type LangueAvis = (typeof LANGUES_AVIS)[number];

export type ContenuAvis = Record<LangueAvis, TexteAvis>;

/** Tous les comptes, ou ceux que l'équipe nomme (pseudo ou adresse exacte, un par ligne). */
export const CIBLES_AVIS = ['tous', 'choisis'] as const;
export type CibleAvis = (typeof CIBLES_AVIS)[number];

/** Un avis préparé, puis envoyé : un message par compte est alors mis en file. */
export const STATUTS_AVIS = ['brouillon', 'envoye'] as const;
export type StatutAvis = (typeof STATUTS_AVIS)[number];

/** Mot que la personne de l'équipe écrit pour confirmer l'envoi. */
export const MOT_CONFIRMATION_AVIS = 'ENVOYER';

/** Une version préparée s'envoie dans ce délai ; au-delà, elle est retirée et l'équipe en prépare une nouvelle. */
export const VALIDITE_BROUILLON_JOURS = 7;

/** Nombre maximal de lignes dans la liste des comptes choisis ; au-delà, « tous les comptes » convient mieux. */
export const LIGNES_MAX = 1000;

export const LONGUEUR_MAX: Record<RubriqueAvis, number> = {
  circonstances: 2000,
  periode: 200,
  renseignements: 2000,
  consequences: 2000,
  mesures: 2000,
  conseils: 2000,
};

/** Titres des rubriques, tels qu'ils paraissent dans le courriel et dans le formulaire. */
export const TITRES_RUBRIQUES: Record<LangueAvis, TexteAvis> = {
  fr: {
    circonstances: 'Ce qui s’est passé',
    periode: 'Date ou période de l’incident',
    renseignements: 'Renseignements touchés',
    consequences: 'Conséquences possibles',
    mesures: `Ce que ${MARQUE} a fait ou va faire`,
    conseils: 'Ce que vous pouvez faire',
  },
  en: {
    circonstances: 'What happened',
    periode: 'Date or period of the incident',
    renseignements: 'Information involved',
    consequences: 'Possible consequences',
    mesures: `What ${MARQUE} has done or will do`,
    conseils: 'What you can do',
  },
};

/** Consignes affichées sous chaque champ du formulaire de l'équipe. */
export const CONSIGNES_RUBRIQUES: TexteAvis = {
  circonstances: 'En phrases simples, sans détail technique et sans renseignement sur une autre personne.',
  periode: 'Date, ou période approximative si elle n’est pas connue avec précision.',
  renseignements: 'Les catégories touchées (par exemple : adresse courriel, sorties). Ne copiez aucun renseignement.',
  consequences: 'Ce qui pourrait arriver à la personne (par exemple : des courriels d’hameçonnage).',
  mesures: 'Ce qui a été fait pour contenir l’incident et éviter qu’il se reproduise, et ce qui reste prévu.',
  conseils: 'Ce que la personne peut faire pour réduire le risque (par exemple : changer un mot de passe réutilisé).',
};

/** Nom du champ de formulaire d'une rubrique dans une langue (« fr-circonstances »). */
export function nomChamp(langue: LangueAvis, rubrique: RubriqueAvis): string {
  return `${langue}-${rubrique}`;
}

export function estCibleAvis(valeur: string): valeur is CibleAvis {
  return (CIBLES_AVIS as readonly string[]).includes(valeur);
}

function longueur(texte: string): number {
  return [...texte].length;
}

/**
 * Valide le texte des deux langues, saisi champ par champ (`nomChamp`). Chaque rubrique est obligatoire : un avis
 * incomplet ne respecterait pas la loi. La période tient sur une ligne ; les autres rubriques peuvent en compter
 * plusieurs.
 */
export function validerContenuAvis(champs: Readonly<Record<string, string>>): Resultat<ContenuAvis> {
  const erreurs: ErreurChamp[] = [];
  const contenu = { fr: {}, en: {} } as ContenuAvis;
  for (const langue of LANGUES_AVIS) {
    for (const rubrique of RUBRIQUES_AVIS) {
      const champ = nomChamp(langue, rubrique);
      const texte = nettoyerTexte(champs[champ] ?? '', rubrique !== 'periode');
      contenu[langue][rubrique] = texte;
      if (texte.length === 0) {
        erreurs.push({
          champ,
          message: langue === 'fr' ? 'Rubrique obligatoire.' : 'Rubrique obligatoire, en anglais.',
        });
      } else if (longueur(texte) > LONGUEUR_MAX[rubrique]) {
        erreurs.push({ champ, message: `Ce texte ne doit pas dépasser ${LONGUEUR_MAX[rubrique]} caractères.` });
      }
    }
  }
  return erreurs.length > 0 ? echec(erreurs) : reussi(contenu);
}

/** Vrai si la valeur a la forme d'un contenu d'avis : deux langues, six rubriques chacune, toutes non vides. */
export function estContenuAvis(valeur: unknown): valeur is ContenuAvis {
  if (typeof valeur !== 'object' || valeur === null) return false;
  const objet = valeur as Record<string, unknown>;
  if (Object.keys(objet).length !== LANGUES_AVIS.length) return false;
  return LANGUES_AVIS.every((langue) => {
    const texte = objet[langue];
    if (typeof texte !== 'object' || texte === null) return false;
    const rubriques = texte as Record<string, unknown>;
    return (
      Object.keys(rubriques).length === RUBRIQUES_AVIS.length &&
      RUBRIQUES_AVIS.every((r) => typeof rubriques[r] === 'string' && (rubriques[r] as string).trim().length > 0)
    );
  });
}

/** Une ligne de la liste des comptes choisis : une adresse si elle contient « @ », un pseudo sinon. */
export type LigneDestinataire = { type: 'courriel'; valeur: string } | { type: 'pseudo'; valeur: string };

/**
 * Lignes de la liste des comptes choisis, normalisées comme à la connexion et à la recherche de l'équipe : lignes
 * vides et doublons retirés, dans l'ordre de saisie. Une virgule ou un point-virgule séparent aussi deux comptes.
 */
export function lignesDestinataires(texte: string): LigneDestinataire[] {
  const vues = new Set<string>();
  const lignes: LigneDestinataire[] = [];
  for (const morceau of texte.split(/[\n,;]+/)) {
    const brut = morceau.trim();
    if (brut.length === 0) continue;
    const ligne: LigneDestinataire = brut.includes('@')
      ? { type: 'courriel', valeur: normaliserCourriel(brut) }
      : { type: 'pseudo', valeur: normaliserPseudo(brut) };
    const cle = `${ligne.type}:${ligne.valeur}`;
    if (vues.has(cle)) continue;
    vues.add(cle);
    lignes.push(ligne);
  }
  return lignes;
}
