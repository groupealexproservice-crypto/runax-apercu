/**
 * Onboarding du coureur : discipline, objectif, niveau, volume, disponibilités, historique.
 * Fonctions pures. Le coach assigné lit ce profil ; il n'invente aucun résultat de course.
 */

import { echec, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';

export const DISCIPLINES = [
  { id: 'route', libelle: 'Route' },
  { id: 'piste', libelle: 'Piste' },
  { id: 'trail', libelle: 'Trail' },
  { id: 'cross', libelle: 'Cross' },
] as const;

export const NIVEAUX = [
  { id: 'debut', libelle: 'Début' },
  { id: 'regulier', libelle: 'Régulier' },
  { id: 'confirme', libelle: 'Confirmé' },
  { id: 'competition', libelle: 'Compétition' },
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

export function libelleDiscipline(id: string): string {
  return DISCIPLINES.find((d) => d.id === id)?.libelle ?? id;
}

export function libelleNiveau(id: string): string {
  return NIVEAUX.find((n) => n.id === id)?.libelle ?? id;
}

export function validerOnboarding(saisie: SaisieOnboarding): Resultat<OnboardingValide> {
  const erreurs: ErreurChamp[] = [];
  const discipline = saisie.discipline.trim();
  if (!estDiscipline(discipline)) {
    erreurs.push({ champ: 'discipline', message: 'Choisissez une discipline : route, piste, trail ou cross.' });
  }
  const niveau = saisie.niveau.trim();
  if (!estNiveau(niveau)) erreurs.push({ champ: 'niveau', message: 'Choisissez votre niveau actuel.' });

  const objectif = nettoyerTexte(saisie.objectif);
  if (objectif === '') erreurs.push({ champ: 'objectif', message: 'Indiquez l’objectif que vous préparez.' });
  else if ([...objectif].length > OBJECTIF_MAX) {
    erreurs.push({ champ: 'objectif', message: `L’objectif ne doit pas dépasser ${OBJECTIF_MAX} caractères.` });
  }

  const volumeBrut = saisie.volumeHebdoMin.trim();
  let volumeHebdoMin = 0;
  if (!/^\d+$/.test(volumeBrut) || Number(volumeBrut) > VOLUME_HEBDO_MAX) {
    erreurs.push({
      champ: 'volumeHebdoMin',
      message: `Le volume hebdomadaire est un nombre de minutes, de 0 à ${VOLUME_HEBDO_MAX}.`,
    });
  } else {
    volumeHebdoMin = Number(volumeBrut);
  }

  const disponibilites = nettoyerTexte(saisie.disponibilites, true);
  if ([...disponibilites].length > DISPONIBILITES_MAX) {
    erreurs.push({
      champ: 'disponibilites',
      message: `Les disponibilités ne doivent pas dépasser ${DISPONIBILITES_MAX} caractères.`,
    });
  }
  const historique = nettoyerTexte(saisie.historique, true);
  if ([...historique].length > HISTORIQUE_MAX) {
    erreurs.push({
      champ: 'historique',
      message: `L’historique ne doit pas dépasser ${HISTORIQUE_MAX} caractères.`,
    });
  }

  if (erreurs.length > 0 || !estDiscipline(discipline) || !estNiveau(niveau)) return echec(erreurs);
  return reussi({ discipline, objectif, niveau, volumeHebdoMin, disponibilites, historique });
}
