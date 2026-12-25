/**
 * Partenaires des challenges collectifs (docs/partenaires.md) : une marque, ce qu'elle soutient, ses lots, ses codes et
 * les demandes reçues. Fonctions pures. Un partenaire ne lit que des sommes, jamais un nom ni une liste.
 */
import type { Locale } from '@/lib/i18n/locales';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { SEUIL_PUBLIC } from './campagnes';
import { courrielValide, normaliserCourriel } from './comptes';
import { TIRAGE_FINAL } from './concours';
import { echec, estDateIso, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';

/** Fiche préparée, accord signé, ou accord terminé : seul le deuxième état s'affiche au public. */
export const STATUTS_MARQUE = ['prospect', 'active', 'terminee'] as const;
export type StatutMarque = (typeof STATUTS_MARQUE)[number];

/** Une marque et un challenge : proposé, approuvé par l'équipe, ou retiré. */
export const STATUTS_PARTENARIAT = ['propose', 'approuve', 'retire'] as const;
export type StatutPartenariat = (typeof STATUTS_PARTENARIAT)[number];

/** Qui peut lire un code : toute personne inscrite, ou celles qui ont au moins une sortie comptée. */
export const ACCES_AVANTAGE = ['inscrits', 'sortie-comptee'] as const;
export type AccesAvantage = (typeof ACCES_AVANTAGE)[number];

export const NOM_MARQUE_MAX = 80;
export const SITE_MARQUE_MAX = 200;
export const TEXTE_PARTENAIRE_MAX = 300;
export const BRIEF_MAX = 1000;
export const REFERENCE_MAX = 200;
export const TITRE_LOT_MAX = 80;
export const DETAILS_LOT_MAX = 500;
export const QUANTITE_LOT_MAX = 1000;
export const VALEUR_LOT_MAX_CENTS = 1_000_000;
export const CODE_MAX = 40;
export const UTILISATIONS_MAX = 1_000_000;
export const ENTREPRISE_MAX = 120;
export const NOM_CONTACT_MAX = 80;
export const MESSAGE_DEMANDE_MAX = 2000;
export const MESSAGE_DEMANDE_MIN = 10;

type Refus = (champ: string, message: string) => void;

function controler<T>(lire: (refuser: Refus) => T): Resultat<T> {
  const erreurs: ErreurChamp[] = [];
  const valeur = lire((champ, message) => erreurs.push({ champ, message }));
  return erreurs.length > 0 ? echec(erreurs) : reussi(valeur);
}

/** Texte d'un champ, refusé hors de ses bornes. */
function texteBorne(
  brut: string,
  champ: string,
  { min = 0, max, lignes = false }: { min?: number; max: number; lignes?: boolean },
  refuser: Refus,
): string {
  const texte = nettoyerTexte(brut, lignes);
  if (texte.length < min || texte.length > max) {
    refuser(champ, min === 0 ? `Au plus ${max} caractères.` : `Écrivez de ${min} à ${max} caractères.`);
  }
  return texte;
}

const CODE = /^[A-Za-z0-9_-]+$/;

export function estCodePromotionnel(code: string): boolean {
  return CODE.test(code) && code.length >= 3 && code.length <= CODE_MAX;
}

function entierSaisi(brut: string, max: number): number | null {
  const texte = brut.replace(/\s/g, '');
  return /^\d+$/.test(texte) && Number(texte) <= max ? Number(texte) : null;
}

export interface SaisieMarque {
  nom: string;
  site: string;
  presentationFr: string;
  presentationEn: string;
}

export interface MarqueValidee extends Omit<SaisieMarque, 'site'> {
  site: string | null;
}

/** Adresse https complète, sans identifiant dedans ; undefined si elle ne convient pas. */
function siteValide(brut: string): string | null | undefined {
  if (brut === '') return null;
  if (!URL.canParse(brut)) return undefined;
  const url = new URL(brut);
  const juste = url.protocol === 'https:' && url.username === '' && url.password === '' && url.hostname.includes('.');
  return juste && url.href.length <= SITE_MARQUE_MAX ? url.href : undefined;
}

export function validerMarque(saisie: SaisieMarque): Resultat<MarqueValidee> {
  return controler((refuser) => {
    const nom = texteBorne(saisie.nom, 'nom', { min: 2, max: NOM_MARQUE_MAX }, refuser);
    const site = siteValide(saisie.site.trim());
    if (site === undefined)
      refuser('site', 'Écrivez une adresse complète, qui commence par https://, ou laissez vide.');
    const borne = { max: TEXTE_PARTENAIRE_MAX };
    return {
      nom,
      site: site ?? null,
      presentationFr: texteBorne(saisie.presentationFr, 'presentationFr', borne, refuser),
      presentationEn: texteBorne(saisie.presentationEn, 'presentationEn', borne, refuser),
    };
  });
}

export interface SaisieAccord {
  accordLe: string;
  /** Où le document signé est classé. Le document lui-même ne se dépose pas ici. */
  accordReference: string;
}

export function validerAccord(saisie: SaisieAccord, aujourdhui: string): Resultat<SaisieAccord> {
  return controler((refuser) => {
    const accordLe = saisie.accordLe.trim();
    if (!estDateIso(accordLe) || accordLe > aujourdhui) refuser('accordLe', 'Écrivez la date de signature.');
    const borne = { min: 3, max: REFERENCE_MAX };
    return { accordLe, accordReference: texteBorne(saisie.accordReference, 'accordReference', borne, refuser) };
  });
}

export interface SaisiePartenariat {
  /** Phrase de la page du challenge. */
  texteFr: string;
  texteEn: string;
  /** Ce qui est convenu, lu par l'équipe et par la marque seulement. */
  brief: string;
}

export function validerPartenariat(saisie: SaisiePartenariat): Resultat<SaisiePartenariat> {
  return controler((refuser) => ({
    texteFr: texteBorne(saisie.texteFr, 'texteFr', { max: TEXTE_PARTENAIRE_MAX }, refuser),
    texteEn: texteBorne(saisie.texteEn, 'texteEn', { max: TEXTE_PARTENAIRE_MAX }, refuser),
    brief: texteBorne(saisie.brief, 'brief', { max: BRIEF_MAX, lignes: true }, refuser),
  }));
}

export type ManquePartenariat = 'accord' | 'texteFr' | 'texteEn';

/** Ce qui manque avant d'approuver : rien ne s'affiche sans accord signé ni sans texte dans les deux langues. */
export function manquesDuPartenariat(
  marque: { statut: StatutMarque },
  partenariat: { texteFr: string; texteEn: string },
): ManquePartenariat[] {
  return [
    ...(marque.statut === 'active' ? [] : (['accord'] as const)),
    ...(['texteFr', 'texteEn'] as const).filter((champ) => partenariat[champ].trim() === ''),
  ];
}

export interface SaisieLot {
  titreFr: string;
  titreEn: string;
  detailsFr: string;
  detailsEn: string;
  quantite: string;
  /** Valeur au détail d'un lot, en dollars canadiens ; vide si elle n'est pas connue. */
  valeur: string;
  /** Numéro de la semaine dont le tirage donne ce lot ; 0 pour le tirage final. */
  semaine: string;
}

export interface LotValide extends Omit<SaisieLot, 'quantite' | 'valeur' | 'semaine'> {
  quantite: number;
  valeurCents: number | null;
  semaine: number;
}

/** « 49,99 » ou « 49.99 » : au plus deux décimales. */
function centsSaisis(brut: string): number | null {
  const lu = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(brut.replace(/\s/g, ''));
  if (!lu) return null;
  return Number(lu[1]) * 100 + Number((lu[2] ?? '').padEnd(2, '0'));
}

export function validerLot(saisie: SaisieLot, nombreDeSemaines: number): Resultat<LotValide> {
  return controler((refuser) => {
    const titre = { min: 2, max: TITRE_LOT_MAX };
    const details = { max: DETAILS_LOT_MAX, lignes: true };
    const quantite = entierSaisi(saisie.quantite, QUANTITE_LOT_MAX) ?? 0;
    const valeurCents = saisie.valeur.trim() === '' ? null : (centsSaisis(saisie.valeur) ?? 0);
    const semaine = entierSaisi(saisie.semaine, nombreDeSemaines);
    const lot = {
      titreFr: texteBorne(saisie.titreFr, 'titreFr', titre, refuser),
      titreEn: texteBorne(saisie.titreEn, 'titreEn', titre, refuser),
      detailsFr: texteBorne(saisie.detailsFr, 'detailsFr', details, refuser),
      detailsEn: texteBorne(saisie.detailsEn, 'detailsEn', details, refuser),
      quantite,
      valeurCents,
      semaine: semaine ?? TIRAGE_FINAL,
    };
    if (quantite < 1) refuser('quantite', `Écrivez un nombre entier, de 1 à ${QUANTITE_LOT_MAX}.`);
    if (valeurCents !== null && (valeurCents < 1 || valeurCents > VALEUR_LOT_MAX_CENTS)) {
      refuser('valeur', `Écrivez un montant en dollars, jusqu’à ${VALEUR_LOT_MAX_CENTS / 100}, ou laissez vide.`);
    }
    if (semaine === null) refuser('semaine', 'Choisissez un tirage de la liste.');
    return lot;
  });
}

export interface SaisieAvantage {
  titreFr: string;
  titreEn: string;
  conditionsFr: string;
  conditionsEn: string;
  code: string;
  debut: string;
  fin: string;
  acces: string;
}

export interface AvantageValide extends Omit<SaisieAvantage, 'acces'> {
  acces: AccesAvantage;
}

export function validerAvantage(saisie: SaisieAvantage): Resultat<AvantageValide> {
  return controler((refuser) => {
    const titre = { min: 2, max: TITRE_LOT_MAX };
    const conditions = { min: 2, max: DETAILS_LOT_MAX, lignes: true };
    const code = saisie.code.trim();
    const debut = saisie.debut.trim();
    const fin = saisie.fin.trim();
    const acces = ACCES_AVANTAGE.find((valeur) => valeur === saisie.acces);
    const avantage = {
      titreFr: texteBorne(saisie.titreFr, 'titreFr', titre, refuser),
      titreEn: texteBorne(saisie.titreEn, 'titreEn', titre, refuser),
      conditionsFr: texteBorne(saisie.conditionsFr, 'conditionsFr', conditions, refuser),
      conditionsEn: texteBorne(saisie.conditionsEn, 'conditionsEn', conditions, refuser),
      code,
      debut,
      fin,
      acces: acces ?? 'inscrits',
    };
    if (!estCodePromotionnel(code)) {
      refuser('code', `De 3 à ${CODE_MAX} lettres sans accent, chiffres, tirets ou traits de soulignement.`);
    }
    if (!estDateIso(debut)) refuser('debut', 'Choisissez une date qui existe.');
    if (!estDateIso(fin)) refuser('fin', 'Choisissez une date qui existe.');
    else if (estDateIso(debut) && fin < debut) refuser('fin', 'Le dernier jour vient après le premier.');
    if (!acces) refuser('acces', 'Choisissez qui reçoit le code.');
    return avantage;
  });
}

export type PhaseAvantage = 'a-venir' | 'ouvert' | 'fini';

export function phaseAvantage({ debut, fin }: { debut: string; fin: string }, jour: string): PhaseAvantage {
  if (jour < debut) return 'a-venir';
  return jour > fin ? 'fini' : 'ouvert';
}

/** Nombre d'utilisations donné par la marque ; null s'il ne se lit pas. */
export function validerUtilisations(brut: string): number | null {
  return entierSaisi(brut, UTILISATIONS_MAX);
}

/** Nombre montré à un partenaire : rien sous le seuil public, zéro compris, pour ne parler de personne. */
export function chiffreAgrege(nombre: number): number | null {
  return nombre >= SEUIL_PUBLIC ? nombre : null;
}

export interface SaisieDemande {
  entreprise: string;
  nom: string;
  courriel: string;
  message: string;
  accord: boolean;
}

export type DemandeValidee = Omit<SaisieDemande, 'accord'>;

/** Noms des champs refusés d'une demande : les pages publiques écrivent le message dans leur langue. */
export type ChampDemande = keyof SaisieDemande;

export function validerDemande(saisie: SaisieDemande): Resultat<DemandeValidee> {
  return controler((refuser) => {
    const courriel = normaliserCourriel(saisie.courriel);
    const demande = {
      entreprise: texteBorne(saisie.entreprise, 'entreprise', { min: 2, max: ENTREPRISE_MAX }, refuser),
      nom: texteBorne(saisie.nom, 'nom', { min: 2, max: NOM_CONTACT_MAX }, refuser),
      courriel,
      message: '',
    };
    if (!courrielValide(courriel)) refuser('courriel', 'Écrivez une adresse courriel complète.');
    const borne = { min: MESSAGE_DEMANDE_MIN, max: MESSAGE_DEMANDE_MAX, lignes: true };
    demande.message = texteBorne(saisie.message, 'message', borne, refuser);
    if (!saisie.accord) refuser('accord', 'Votre accord est nécessaire pour garder la demande.');
    return demande;
  });
}

/**
 * Accord lu avant d'envoyer une demande, repris mot pour mot dans le registre des traitements (docs/juridique). Un texte
 * déjà présenté ne change plus : le corriger demande une nouvelle version.
 */
export const ACCORD_DEMANDE: { version: string; textes: Readonly<Record<Locale, string>> } = {
  version: '2026-12-24',
  textes: {
    fr: `J’accepte que ${MARQUE} garde ces informations pour étudier ma demande et y répondre. Seule l’équipe les lit, elles ne servent à aucune publicité, et elles sont effacées au plus tard 12 mois après leur réception. Je peux demander leur suppression à tout moment.`,
    en: `I agree that ${MARQUE} keeps this information to study my request and reply to it. Only the team reads it, it is not used for any advertising, and it is erased at the latest 12 months after it is received. I can ask for it to be deleted at any time.`,
  },
};
