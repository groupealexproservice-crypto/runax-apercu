/**
 * Onboarding du coureur : discipline, objectif, niveau, volume, disponibilités, historique.
 * Fonctions pures. Le profil reste privé : il règle l'Académie et le volume de la page Performance ; aucun résultat de
 * course n'est inventé.
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { echec, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';

export const DISCIPLINES = [
  { id: 'route', libelle: 'Route', libelleEn: 'Road' },
  { id: 'piste', libelle: 'Piste', libelleEn: 'Track' },
  { id: 'trail', libelle: 'Trail', libelleEn: 'Trail' },
  { id: 'cross', libelle: 'Cross', libelleEn: 'Cross-country' },
] as const;

export const NIVEAUX = [
  { id: 'debut', libelle: 'Début', libelleEn: 'Starting out' },
  { id: 'regulier', libelle: 'Régulier', libelleEn: 'Regular' },
  { id: 'confirme', libelle: 'Confirmé', libelleEn: 'Experienced' },
  { id: 'competition', libelle: 'Compétition', libelleEn: 'Competition' },
] as const;

export const OBJECTIF_MAX = 200;
export const DISPONIBILITES_MAX = 500;
export const HISTORIQUE_MAX = 2000;
export const VOLUME_HEBDO_MAX = 1200;

export interface SaisieOnboarding {
  discipline: string;
  objectif: string;
  niveau: string;
  volumeHebdoMin: string;
  disponibilites: string;
  historique: string;
}

export interface OnboardingValide {
  discipline: (typeof DISCIPLINES)[number]['id'];
  objectif: string;
  niveau: (typeof NIVEAUX)[number]['id'];
  volumeHebdoMin: number;
  disponibilites: string;
  historique: string;
}

function estDiscipline(id: string): id is OnboardingValide['discipline'] {
  return DISCIPLINES.some((d) => d.id === id);
}

function estNiveau(id: string): id is OnboardingValide['niveau'] {
  return NIVEAUX.some((n) => n.id === id);
}

function nomme(option: { libelle: string; libelleEn: string } | undefined, id: string, langue: Locale): string {
  if (!option) return id;
  return langue === 'en' ? option.libelleEn : option.libelle;
}

export function libelleDiscipline(id: string, langue: Locale = defaultLocale): string {
  return nomme(
    DISCIPLINES.find((d) => d.id === id),
    id,
    langue,
  );
}

export function libelleNiveau(id: string, langue: Locale = defaultLocale): string {
  return nomme(
    NIVEAUX.find((n) => n.id === id),
    id,
    langue,
  );
}

const MESSAGES_ONBOARDING = {
  fr: {
    discipline: 'Choisissez une discipline : route, piste, trail ou cross.',
    niveau: 'Choisissez votre niveau actuel.',
    objectif: 'Indiquez l’objectif que vous préparez.',
    objectifLong: `L’objectif ne doit pas dépasser ${OBJECTIF_MAX} caractères.`,
    volume: `Le volume hebdomadaire est un nombre de minutes, de 0 à ${VOLUME_HEBDO_MAX}.`,
    disponibilites: `Les disponibilités ne doivent pas dépasser ${DISPONIBILITES_MAX} caractères.`,
    historique: `L’historique ne doit pas dépasser ${HISTORIQUE_MAX} caractères.`,
  },
  en: {
    discipline: 'Choose a discipline: road, track, trail or cross-country.',
    niveau: 'Choose your current level.',
    objectif: 'Enter the goal you are training for.',
    objectifLong: `The goal must not exceed ${OBJECTIF_MAX} characters.`,
    volume: `The weekly volume is a number of minutes, from 0 to ${VOLUME_HEBDO_MAX}.`,
    disponibilites: `Availability must not exceed ${DISPONIBILITES_MAX} characters.`,
    historique: `The history must not exceed ${HISTORIQUE_MAX} characters.`,
  },
} as const satisfies Record<Locale, Record<string, string>>;

export function validerOnboarding(
  saisie: SaisieOnboarding,
  langue: Locale = defaultLocale,
): Resultat<OnboardingValide> {
  const m = MESSAGES_ONBOARDING[langue];
  const erreurs: ErreurChamp[] = [];
  const discipline = saisie.discipline.trim();
  if (!estDiscipline(discipline)) {
    erreurs.push({ champ: 'discipline', message: m.discipline });
  }
  const niveau = saisie.niveau.trim();
  if (!estNiveau(niveau)) erreurs.push({ champ: 'niveau', message: m.niveau });

  const objectif = nettoyerTexte(saisie.objectif);
  if (objectif === '') erreurs.push({ champ: 'objectif', message: m.objectif });
  else if ([...objectif].length > OBJECTIF_MAX) {
    erreurs.push({ champ: 'objectif', message: m.objectifLong });
  }

  const volumeBrut = saisie.volumeHebdoMin.trim();
  let volumeHebdoMin = 0;
  if (!/^\d+$/.test(volumeBrut) || Number(volumeBrut) > VOLUME_HEBDO_MAX) {
    erreurs.push({
      champ: 'volumeHebdoMin',
      message: m.volume,
    });
  } else {
    volumeHebdoMin = Number(volumeBrut);
  }

  const disponibilites = nettoyerTexte(saisie.disponibilites, true);
  if ([...disponibilites].length > DISPONIBILITES_MAX) {
    erreurs.push({
      champ: 'disponibilites',
      message: m.disponibilites,
    });
  }
  const historique = nettoyerTexte(saisie.historique, true);
  if ([...historique].length > HISTORIQUE_MAX) {
    erreurs.push({
      champ: 'historique',
      message: m.historique,
    });
  }

  if (erreurs.length > 0 || !estDiscipline(discipline) || !estNiveau(niveau)) return echec(erreurs);
  return reussi({ discipline, objectif, niveau, volumeHebdoMin, disponibilites, historique });
}
