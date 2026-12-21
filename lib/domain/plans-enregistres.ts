/**
 * Plans enregistrés dans Mon espace.
 *
 * Un plan enregistré est un instantané : il ne change pas si le générateur évolue, et il n'est jamais
 * présenté comme un plan validé par un entraîneur. Son contenu est toujours généré par le serveur, à partir
 * de paramètres vérifiés : le navigateur ne fournit jamais les séances. Le plan enregistré et son titre restent en
 * français (« Mes plans » n'est pas traduit) ; les messages de la vérification suivent la langue de la page.
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import {
  OBJECTIFS,
  validerParametres,
  type Discipline,
  type Jour,
  type Niveau,
  type ParametresPlan,
  type PlanGenere,
} from './plan';

/** Nombre maximal de plans enregistrés par compte. Au-delà, la personne supprime un plan avant d'en ajouter un. */
export const LIMITE_PLANS_PAR_COMPTE = 10;

const DISCIPLINES: readonly Discipline[] = ['piste', 'route', 'trail'];
const NIVEAUX: readonly Niveau[] = ['debutant', 'intermediaire', 'avance'];

export interface PlanEnregistre {
  id: string;
  /** Horodatage ISO 8601 en UTC. */
  creeLe: string;
  titre: string;
  plan: PlanGenere;
}

/** Titre lisible, construit à partir des paramètres vérifiés. */
export function titreDuPlan(parametres: ParametresPlan): string {
  const objectif = OBJECTIFS.find((o) => o.id === parametres.objectif)?.label ?? parametres.objectif;
  return `${objectif} · ${parametres.semaines} semaines · ${parametres.joursDisponibles.length} jours par semaine`;
}

/** Champs bruts d'un formulaire, avant vérification. */
export interface ChampsPlan {
  discipline: string;
  objectif: string;
  niveau: string;
  semaines: string;
  joursDisponibles: string[];
  sortieLongueJour: string;
  dureeDepartMin: string;
}

export type ResultatParametres = { parametres: ParametresPlan } | { erreur: string };

/** Un jour de la semaine, de 0 à 6. Un champ vide ou hors de cet intervalle n'est pas un jour. */
function jourValide(texte: string): Jour | null {
  if (texte.trim() === '') return null;
  const valeur = Number(texte);
  return Number.isInteger(valeur) && valeur >= 0 && valeur <= 6 ? (valeur as Jour) : null;
}

/**
 * Lit les champs d'un formulaire et renvoie des paramètres vérifiés, ou le premier problème rencontré.
 * La sortie longue et la durée de départ sont facultatives : un champ vide ne les renseigne pas.
 * Les bornes de la durée et de la durée du plan sont celles du générateur (`validerParametres`). Les messages sont
 * dans la langue demandée (français par défaut).
 */
export function parametresDepuisChamps(champs: ChampsPlan, langue: Locale = defaultLocale): ResultatParametres {
  const t = getT(langue);
  const discipline = DISCIPLINES.find((d) => d === champs.discipline);
  if (!discipline) return { erreur: t('plan.errors.discipline') };
  const niveau = NIVEAUX.find((n) => n === champs.niveau);
  if (!niveau) return { erreur: t('plan.errors.level') };
  if (champs.semaines.trim() === '' || !Number.isInteger(Number(champs.semaines))) {
    return { erreur: t('plan.errors.weeksInteger') };
  }

  const jours: Jour[] = [];
  for (const texte of champs.joursDisponibles) {
    const jour = jourValide(texte);
    if (jour === null) return { erreur: t('plan.errors.day') };
    if (!jours.includes(jour)) jours.push(jour);
  }
  jours.sort((a, b) => a - b);

  const parametres: ParametresPlan = {
    discipline,
    objectif: champs.objectif,
    niveau,
    semaines: Number(champs.semaines),
    joursDisponibles: jours,
  };

  if (champs.sortieLongueJour.trim() !== '') {
    const longue = jourValide(champs.sortieLongueJour);
    if (longue === null) return { erreur: t('plan.errors.longRunDay') };
    parametres.sortieLongueJour = longue;
  }
  if (champs.dureeDepartMin.trim() !== '') {
    const duree = Number(champs.dureeDepartMin);
    if (!Number.isInteger(duree)) {
      return { erreur: t('plan.errors.firstWeekInteger') };
    }
    parametres.dureeDepartMin = duree;
  }

  const probleme = validerParametres(parametres, langue);
  if (probleme) return { erreur: probleme };
  return { parametres };
}
