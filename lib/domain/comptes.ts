/**
 * Règles des comptes membres : courriel, pseudo, mot de passe, consentements.
 * Fonctions pures. Le hachage du mot de passe est dans lib/serveur, jamais ici.
 */

import { ageRevolu, paysChoisi, type ConfigurationAges } from './age';
import { echec, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';

export const MOT_DE_PASSE_MIN = 12;
export const MOT_DE_PASSE_MAX = 200;
export const COURRIEL_MAX = 254;
export const BIOGRAPHIE_MAX = 300;
/** Version de la politique de confidentialité acceptée à l'inscription. */
export const POLITIQUE_VERSION = '2026-12-13';
export const MOT_CONFIRMATION_SUPPRESSION = 'SUPPRIMER';

/** 3 à 24 caractères ASCII : lettres, chiffres, tiret et tiret bas ; début par une lettre ou un chiffre. */
export const PSEUDO_REGLE = /^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/;

/**
 * Pseudos réservés : aucun membre ne doit pouvoir laisser croire qu'il parle au nom de RUNAX ou du coach.
 * Liste à compléter au besoin, en minuscules et sans accents.
 */
export const PSEUDOS_RESERVES: ReadonlySet<string> = new Set([
  'runax',
  'alex',
  'alexandre',
  'admin',
  'administrateur',
  'administration',
  'support',
  'coach',
  'equipe',
  'moderation',
  'benamor',
  'ben-amor',
  'alexandre-ben-amor',
]);

export function normaliserCourriel(brut: string): string {
  return brut.trim().toLowerCase();
}

export function courrielValide(brut: string): boolean {
  const courriel = normaliserCourriel(brut);
  return courriel.length <= COURRIEL_MAX && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(courriel);
}

export function normaliserPseudo(brut: string): string {
  return brut.trim().toLowerCase();
}

export function validerPseudo(brut: string): Resultat<string> {
  const pseudo = brut.trim();
  if (!PSEUDO_REGLE.test(pseudo)) {
    return echec([
      {
        champ: 'pseudo',
        message:
          'Le pseudo compte de 3 à 24 caractères : lettres sans accent, chiffres, tiret ou tiret bas. Il commence par une lettre ou un chiffre.',
      },
    ]);
  }
  if (PSEUDOS_RESERVES.has(normaliserPseudo(pseudo))) {
    return echec([{ champ: 'pseudo', message: 'Ce pseudo est réservé. Choisissez-en un autre.' }]);
  }
  return reussi(pseudo);
}

export function validerMotDePasse(brut: string): Resultat<string> {
  const longueur = [...brut].length;
  if (longueur < MOT_DE_PASSE_MIN) {
    return echec([
      { champ: 'motDePasse', message: `Le mot de passe doit contenir au moins ${MOT_DE_PASSE_MIN} caractères.` },
    ]);
  }
  if (longueur > MOT_DE_PASSE_MAX) {
    return echec([
      { champ: 'motDePasse', message: `Le mot de passe ne doit pas dépasser ${MOT_DE_PASSE_MAX} caractères.` },
    ]);
  }
  return reussi(brut);
}

export interface EntreeInscription {
  pseudo: string;
  courriel: string;
  motDePasse: string;
  /** Code du pays ou de la région de résidence (lib/domain/age.ts). */
  pays: string;
  /** Date de naissance « AAAA-MM-JJ » : sert seulement à vérifier l'âge minimal, jamais conservée. */
  naissance: string;
  politiqueAcceptee: boolean;
}

export interface InscriptionValidee {
  pseudo: string;
  courriel: string;
  motDePasse: string;
  pays: string;
  /** Âge minimal appliqué (13 à 16 ans), gardé avec le compte comme trace de la vérification. */
  ageMinimum: number;
}

/**
 * Inscription. L'âge est vérifié selon le pays choisi, à la date du jour `aujourdhui` (« AAAA-MM-JJ ») ; la date de
 * naissance n'est pas rendue dans la valeur validée, donc jamais conservée.
 */
export function validerInscription(
  entree: EntreeInscription,
  ages: ConfigurationAges,
  aujourdhui: string,
): Resultat<InscriptionValidee> {
  const erreurs: ErreurChamp[] = [];
  const pseudo = validerPseudo(entree.pseudo);
  if (!pseudo.ok) erreurs.push(...pseudo.erreurs);
  const courriel = normaliserCourriel(entree.courriel);
  if (!courrielValide(courriel)) {
    erreurs.push({ champ: 'courriel', message: 'Entrez une adresse courriel valide.' });
  }
  const motDePasse = validerMotDePasse(entree.motDePasse);
  if (!motDePasse.ok) erreurs.push(...motDePasse.erreurs);
  const pays = paysChoisi(entree.pays, ages);
  if (!pays) {
    erreurs.push({ champ: 'pays', message: 'Choisissez votre pays ou votre région de résidence.' });
  }
  const age = ageRevolu(entree.naissance, aujourdhui);
  if (age === null) {
    erreurs.push({ champ: 'naissance', message: 'Entrez votre date de naissance (jour, mois et année).' });
  } else if (pays && age < pays.age) {
    erreurs.push({
      champ: 'naissance',
      message: `RUNAX est ouvert à partir de ${pays.age} ans pour ${pays.nom}. Vous ne pouvez pas encore créer de compte.`,
    });
  }
  if (!entree.politiqueAcceptee) {
    erreurs.push({
      champ: 'politique',
      message: 'Lisez la politique de confidentialité, puis cochez la case pour continuer.',
    });
  }
  if (!pseudo.ok || !motDePasse.ok || !pays || erreurs.length > 0) return echec(erreurs);
  return reussi({
    pseudo: pseudo.valeur,
    courriel,
    motDePasse: motDePasse.valeur,
    pays: pays.code,
    ageMinimum: pays.age,
  });
}

export interface ConnexionValidee {
  courriel: string;
  motDePasse: string;
}

export function validerConnexion(entree: { courriel: string; motDePasse: string }): Resultat<ConnexionValidee> {
  const erreurs: ErreurChamp[] = [];
  const courriel = normaliserCourriel(entree.courriel);
  if (!courrielValide(courriel)) {
    erreurs.push({ champ: 'courriel', message: 'Entrez une adresse courriel valide.' });
  }
  const longueur = [...entree.motDePasse].length;
  if (longueur === 0 || longueur > MOT_DE_PASSE_MAX) {
    erreurs.push({ champ: 'motDePasse', message: 'Entrez votre mot de passe.' });
  }
  if (erreurs.length > 0) return echec(erreurs);
  return reussi({ courriel, motDePasse: entree.motDePasse });
}

export function validerBiographie(brut: string): Resultat<string> {
  const texte = nettoyerTexte(brut, true);
  if ([...texte].length > BIOGRAPHIE_MAX) {
    return echec([
      { champ: 'biographie', message: `La présentation ne doit pas dépasser ${BIOGRAPHIE_MAX} caractères.` },
    ]);
  }
  return reussi(texte);
}

export function confirmationSuppressionValide(brut: string): boolean {
  return brut.trim() === MOT_CONFIRMATION_SUPPRESSION;
}

/**
 * Chemin où renvoyer une personne après la connexion. Seul un chemin interne est accepté,
 * pour qu'un lien piégé ne puisse pas envoyer ailleurs.
 */
export function suiteSure(brut: string, defaut = '/mon-espace'): string {
  const chemin = brut.trim();
  if (chemin.length === 0 || chemin.length > 200) return defaut;
  if (!chemin.startsWith('/') || chemin.startsWith('//') || chemin.includes('\\')) return defaut;
  return chemin;
}
