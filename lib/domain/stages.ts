/**
 * Stages de course (docs/stages.md) : ce que l'équipe écrit et relit, ce qui manque avant de publier, et quand une
 * personne peut signaler son intérêt. Fonctions pures, sans horloge. Une demande n'est ni une inscription, ni une
 * réservation, ni un paiement, et aucun prix ne s'écrit ici.
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Locale } from '@/lib/i18n/locales';
import { estSlug, SLUG_MAX, slugDepuis } from './campagnes';
import type { CampInteret, NiveauCamp } from './camps-interet';
import { courrielValide, normaliserCourriel } from './comptes';
import { CONSERVATION, JOUR_MS } from './conservation';
import { debutDuJour, estFuseau, jourDans } from './fuseaux';
import {
  ajouterJoursIso,
  echec,
  estDateIso,
  nettoyerTexte,
  reussi,
  type ErreurChamp,
  type Resultat,
} from './validation';

/** Brouillon, ouvert aux demandes, fermé aux demandes, ou retiré du site. */
export const STATUTS_STAGE = ['brouillon', 'publie', 'ferme', 'archive'] as const;
export type StatutStage = (typeof STATUTS_STAGE)[number];

export const MOTIFS_FERMETURE = ['closes', 'complet', 'annule'] as const;
export type MotifFermeture = (typeof MOTIFS_FERMETURE)[number];

export const NIVEAUX_STAGE = ['tous', 'decouverte', 'regulier', 'avance'] as const satisfies readonly NiveauCamp[];

export const DUREE_STAGE_MAX_JOURS = 31;
export const PLACES_STAGE_MAX = 500;
export const DEMANDES_STAGE_MAX = 2000;

/** Longueur permise de chaque texte, la même en français et en anglais. */
export const LONGUEURS_STAGE = {
  titre: 80,
  resume: 200,
  lieu: 120,
  description: 2000,
  encadrement: 1000,
  conditions: 2000,
} as const;
export const LONGUEURS_JOUR = { titre: 80, texte: 1000 } as const;

type Bilingue<T extends string> = `${T}Fr` | `${T}En`;
export type TexteStage = Bilingue<keyof typeof LONGUEURS_STAGE>;
export type TexteJour = Bilingue<keyof typeof LONGUEURS_JOUR>;

const bilingues = <T extends string>(longueurs: Readonly<Record<T, number>>) =>
  (Object.keys(longueurs) as T[]).flatMap((nom) => [`${nom}Fr`, `${nom}En`] as Bilingue<T>[]);
export const TEXTES_STAGE: readonly TexteStage[] = bilingues(LONGUEURS_STAGE);
export const TEXTES_JOUR: readonly TexteJour[] = bilingues(LONGUEURS_JOUR);

export const longueurStage = (champ: TexteStage): number =>
  LONGUEURS_STAGE[champ.slice(0, -2) as keyof typeof LONGUEURS_STAGE];
export const longueurJour = (champ: TexteJour): number =>
  LONGUEURS_JOUR[champ.slice(0, -2) as keyof typeof LONGUEURS_JOUR];

/** Fiche d'un stage, telle que l'équipe l'écrit. Un nombre pas encore connu vaut null, jamais zéro. */
export interface FicheStage extends Record<TexteStage, string> {
  slug: string;
  debut: string;
  fin: string;
  fuseau: string;
  niveau: NiveauCamp;
  /** Places du stage. */
  places: number | null;
  /** Nombre de demandes à partir duquel il n'en reçoit plus ; null sans limite. */
  demandesMax: number | null;
  /** Adresse où écrire à l'équipe au sujet du stage, montrée sur sa page ; vide tant qu'elle manque. */
  contact: string;
}

export type SaisieStage = Record<keyof FicheStage, string>;

/** Une journée du programme : 1 pour le premier jour, quelles que soient les dates. */
export interface JourStage extends Record<TexteJour, string> {
  numero: number;
}

/** Ce dont dépend l'ouverture aux demandes. */
export interface EtatStage {
  statut: StatutStage;
  motifFermeture: MotifFermeture | null;
  debut: string;
  fin: string;
  fuseau: string;
  demandesMax: number | null;
}

type Refus = (champ: string, message: string) => void;

function controler<T>(lire: (refuser: Refus) => T): Resultat<T> {
  const erreurs: ErreurChamp[] = [];
  const valeur = lire((champ, message) => erreurs.push({ champ, message }));
  return erreurs.length > 0 ? echec(erreurs) : reussi(valeur);
}

const SOMME = /[$€£]\s*\d|\d[\d\s.,]*(?:[$€£]|(?:CAD|USD|EUR|GBP|dollars?|euros?)(?![\p{L}\d]))/iu;

/** Vrai si un texte annonce une somme d'argent : « 350 $ », « $350 », « 200 euros ». */
export function mentionneUnPrix(texte: string): boolean {
  return SOMME.test(texte);
}

const SANS_PRIX = 'Aucun prix ne se publie pour l’instant : retirez la somme.';

function lireTexte(brut: string, champ: string, max: number, lignes: boolean, refuser: Refus): string {
  const texte = nettoyerTexte(brut, lignes);
  if ([...texte].length > max) refuser(champ, `Au plus ${max} caractères.`);
  else if (mentionneUnPrix(texte)) refuser(champ, SANS_PRIX);
  return texte;
}

/** Nombre entier de 1 à `max` ; null si le champ est vide. */
function lireNombre(brut: string, champ: string, max: number, refuser: Refus): number | null {
  const texte = brut.replace(/\s/g, '');
  if (texte === '') return null;
  const nombre = /^\d+$/.test(texte) ? Number(texte) : 0;
  if (nombre < 1 || nombre > max) refuser(champ, `Écrivez un nombre entier de 1 à ${max}, ou laissez vide.`);
  return nombre;
}

/** Textes d'une ou plusieurs lignes : les seconds gardent leurs retours à la ligne. */
const MULTILIGNES: ReadonlySet<string> = new Set(['description', 'encadrement', 'conditions', 'texte']);
const enLignes = (champ: string) => MULTILIGNES.has(champ.slice(0, -2));

/** Valide la saisie de l'équipe. Pages d'administration en français seulement : messages en français. */
export function validerStage(saisie: SaisieStage): Resultat<FicheStage> {
  return controler((refuser) => {
    const textes = Object.fromEntries(
      TEXTES_STAGE.map((champ) => [
        champ,
        lireTexte(saisie[champ], champ, longueurStage(champ), enLignes(champ), refuser),
      ]),
    ) as Record<TexteStage, string>;
    const titreCourt = [...textes.titreFr].length < 3;
    if (titreCourt) refuser('titreFr', 'Écrivez au moins le titre français : 3 caractères ou plus.');

    const slugSaisi = saisie.slug.trim();
    const slug = slugSaisi === '' ? slugDepuis(textes.titreFr) : slugSaisi;
    if (!estSlug(slug) && !(slugSaisi === '' && titreCourt)) {
      refuser('slug', `Adresse de 3 à ${SLUG_MAX} caractères : lettres sans accent, chiffres et traits d’union.`);
    }

    const debut = saisie.debut.trim();
    const fin = saisie.fin.trim();
    if (!estDateIso(debut)) refuser('debut', 'Choisissez une date qui existe.');
    if (!estDateIso(fin)) refuser('fin', 'Choisissez une date qui existe.');
    else if (estDateIso(debut) && fin < debut) refuser('fin', 'Le dernier jour vient après le premier.');
    else if (estDateIso(debut) && fin > ajouterJoursIso(debut, DUREE_STAGE_MAX_JOURS - 1)) {
      refuser('fin', `Un stage dure ${DUREE_STAGE_MAX_JOURS} jours au plus.`);
    }

    const fuseau = saisie.fuseau.trim();
    if (!estFuseau(fuseau)) refuser('fuseau', 'Choisissez un fuseau de la liste.');
    const niveau = NIVEAUX_STAGE.find((n) => n === saisie.niveau);
    if (niveau === undefined) refuser('niveau', 'Choisissez un niveau de la liste.');

    const contact = normaliserCourriel(saisie.contact);
    if (contact !== '' && !courrielValide(contact)) refuser('contact', 'Écrivez une adresse courriel complète.');

    return {
      ...textes,
      slug,
      debut,
      fin,
      fuseau,
      niveau: niveau ?? 'tous',
      places: lireNombre(saisie.places, 'places', PLACES_STAGE_MAX, refuser),
      demandesMax: lireNombre(saisie.demandesMax, 'demandesMax', DEMANDES_STAGE_MAX, refuser),
      contact,
    };
  });
}

/** Une fiche telle que son formulaire la montre. */
export function saisieDuStage(fiche: FicheStage): SaisieStage {
  const { slug, debut, fin, fuseau, niveau, contact } = fiche;
  const textes = Object.fromEntries(TEXTES_STAGE.map((champ) => [champ, fiche[champ]])) as Record<TexteStage, string>;
  const nombre = (valeur: number | null) => (valeur === null ? '' : String(valeur));
  return {
    ...textes,
    slug,
    debut,
    fin,
    fuseau,
    niveau,
    contact,
    places: nombre(fiche.places),
    demandesMax: nombre(fiche.demandesMax),
  };
}

/** Dates des jours d'un stage, du premier au dernier. */
export function joursDuStage({ debut, fin }: Pick<FicheStage, 'debut' | 'fin'>): string[] {
  const jours: string[] = [];
  for (let jour = debut; jour <= fin && jours.length < DUREE_STAGE_MAX_JOURS; jour = ajouterJoursIso(jour, 1)) {
    jours.push(jour);
  }
  return jours;
}

/** Nom d'un champ du programme dans son formulaire : « jour-2-titreFr ». */
export const champDuJour = (numero: number, champ: TexteJour) => `jour-${numero}-${champ}`;

/** Programme lu du formulaire. Une journée sans aucun texte n'est pas gardée : elle reste à écrire. */
export function validerProgramme(lire: (champ: string) => string, nombre: number): Resultat<JourStage[]> {
  return controler((refuser) =>
    Array.from({ length: nombre }, (_, i) => {
      const numero = i + 1;
      const textes = Object.fromEntries(
        TEXTES_JOUR.map((champ) => {
          const nom = champDuJour(numero, champ);
          return [champ, lireTexte(lire(nom), nom, longueurJour(champ), enLignes(champ), refuser)];
        }),
      ) as Record<TexteJour, string>;
      return { numero, ...textes };
    }).filter((jour) => TEXTES_JOUR.some((champ) => jour[champ] !== '')),
  );
}

/** Journées dont un texte manque, dans l'une des deux langues. */
export function joursIncomplets(stage: Pick<FicheStage, 'debut' | 'fin'>, programme: readonly JourStage[]): number[] {
  const parNumero = new Map(programme.map((jour) => [jour.numero, jour]));
  return joursDuStage(stage)
    .map((_, i) => i + 1)
    .filter((numero) => {
      const jour = parNumero.get(numero);
      return !jour || TEXTES_JOUR.some((champ) => jour[champ] === '');
    });
}

export type ManqueStage = TexteStage | 'dates' | 'places' | 'contact' | 'programme';

/** Ce qui empêche de relire ou de publier : rien ne se publie dans une seule langue, ni à une date passée. */
export function manquesStage(stage: FicheStage, programme: readonly JourStage[], maintenant: Date): ManqueStage[] {
  const manques: ManqueStage[] = TEXTES_STAGE.filter((champ) => stage[champ] === '');
  if (jourDans(maintenant, stage.fuseau) >= stage.debut) manques.push('dates');
  if (stage.places === null) manques.push('places');
  if (stage.contact === '') manques.push('contact');
  if (joursIncomplets(stage, programme).length > 0) manques.push('programme');
  return manques;
}

/** Vrai si ce changement touche ce sur quoi une personne a décidé : dates, lieu ou niveau. */
export function changeLEssentiel(avant: FicheStage, apres: FicheStage): boolean {
  return (['debut', 'fin', 'fuseau', 'lieuFr', 'lieuEn', 'niveau'] as const).some(
    (champ) => avant[champ] !== apres[champ],
  );
}

export type PhaseStage =
  | 'brouillon'
  /** Les demandes sont ouvertes. */
  | 'ouvert'
  /** Le nombre de demandes prévu est atteint : un retrait en rouvre une. */
  | 'limite'
  | MotifFermeture
  | 'commence'
  | 'termine'
  | 'archive';

export function phaseStage(stage: EtatStage, demandes: number, maintenant: Date): PhaseStage {
  if (stage.statut === 'brouillon' || stage.statut === 'archive') return stage.statut;
  if (stage.motifFermeture === 'annule') return 'annule';
  const aujourdhui = jourDans(maintenant, stage.fuseau);
  if (aujourdhui > stage.fin) return 'termine';
  if (aujourdhui >= stage.debut) return 'commence';
  if (stage.motifFermeture !== null) return stage.motifFermeture;
  return stage.demandesMax !== null && demandes >= stage.demandesMax ? 'limite' : 'ouvert';
}

/** Le stage tel que le lit la règle de l'intérêt (./camps-interet.ts), qui décide seule d'une demande. */
export function campDe(
  stage: EtatStage & Pick<FicheStage, 'niveau' | 'places'> & { id: string },
  demandes: number,
): CampInteret {
  const complet = stage.demandesMax !== null && demandes >= stage.demandesMax;
  return {
    id: stage.id,
    debut: debutDuJour(stage.debut, stage.fuseau),
    fin: debutDuJour(ajouterJoursIso(stage.fin, 1), stage.fuseau),
    fuseau: stage.fuseau,
    niveau: stage.niveau,
    capacite: stage.places,
    disponibilite: stage.statut !== 'publie' ? 'inconnue' : complet ? 'complete' : 'offerte',
  };
}

const GARDE_JOURS = CONSERVATION.demandesStage.jours;

/** Instant à partir duquel les demandes d'un stage sont effacées : le premier des trois délais qui passe. */
export function finDeGarde(
  stage: Pick<EtatStage, 'fin' | 'fuseau' | 'motifFermeture'> & { fermeLe: string | null; archiveLe: string | null },
): string {
  const apres = (instant: string) => new Date(Date.parse(instant) + GARDE_JOURS * JOUR_MS).toISOString();
  const bornes = [apres(debutDuJour(ajouterJoursIso(stage.fin, 1), stage.fuseau))];
  if (stage.motifFermeture === 'annule' && stage.fermeLe !== null) bornes.push(apres(stage.fermeLe));
  if (stage.archiveLe !== null) bornes.push(apres(stage.archiveLe));
  return bornes.sort()[0] as string;
}

/**
 * Accord lu avant de signaler son intérêt, repris mot pour mot dans le registre des traitements (docs/juridique). Un texte
 * déjà présenté ne change plus : le corriger demande une nouvelle version. La plateforme ne garde aucune date de
 * naissance : la personne déclare qu'elle est majeure, et un parent ou un tuteur écrit pour une personne mineure.
 */
export const ACCORD_INTERET: {
  version: string;
  textes: Readonly<Record<Locale, { accord: string; majorite: string }>>;
} = {
  version: '2026-12-27',
  textes: {
    fr: {
      accord: `J’accepte que l’équipe de ${MARQUE} voie mon pseudo, l’adresse courriel de mon compte, la langue de la page et la date de ma demande, et qu’elle m’écrive au sujet de ce stage, sans aucune publicité. Je peux retirer ma demande à tout moment ; elle est effacée au plus tard ${GARDE_JOURS} jours après la fin du stage.`,
      majorite: 'J’ai atteint l’âge de la majorité là où j’habite.',
    },
    en: {
      accord: `I agree that the ${MARQUE} team sees my username, my account’s email address, the language of this page and the date of my request, and writes to me about this camp, without any advertising. I can withdraw my request at any time; it is erased at the latest ${GARDE_JOURS} days after the camp ends.`,
      majorite: 'I have reached the age of majority where I live.',
    },
  },
};
