/**
 * Règles des comptes membres : courriel, pseudo, mot de passe, consentements.
 * Fonctions pures. Le hachage du mot de passe est dans lib/serveur, jamais ici. Les messages d'erreur sont dans
 * messages/*.json (section « account.errors ») ; chaque validation les rend dans la langue demandée, en français par
 * défaut.
 */

import { MARQUE } from '@/lib/ecosysteme/marque';
import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { ageRevolu, nomDuPays, paysChoisi, type ConfigurationAges } from './age';
import { echec, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';

export const MOT_DE_PASSE_MIN = 12;
export const MOT_DE_PASSE_MAX = 200;
export const COURRIEL_MAX = 254;
export const BIOGRAPHIE_MAX = 300;
export const PRENOM_MAX = 40;
/** Lettres, espaces, apostrophes et traits d’union. Un chiffre ferait réapparaître un identifiant. */
const PRENOM_REGLE = /^[\p{L}](?:[\p{L} '’-]{0,38}[\p{L}])?$/u;

/** Salut de l'écran Aujourd'hui, dans la langue de la page. Jamais le pseudo ni un identifiant de compte. */
export function salutation(prenom: string | null | undefined, langue: Locale = defaultLocale): string {
  const nom = (prenom ?? '').trim();
  const t = getT(langue);
  return nom === '' ? t('account.hello') : t('account.helloName', { name: nom });
}

export function validerPrenom(brut: string, langue: Locale = defaultLocale): Resultat<string> {
  const prenom = nettoyerTexte(brut);
  if (prenom === '') return reussi('');
  if (prenom.length > PRENOM_MAX || !PRENOM_REGLE.test(prenom)) {
    return echec([{ champ: 'prenom', message: getT(langue)('account.errors.firstName') }]);
  }
  return reussi(prenom);
}

/**
 * Version en vigueur de la politique de confidentialité (date de son texte), acceptée à l'inscription. La changer
 * redemande l'accord de chaque compte existant à sa prochaine visite : réécrire alors aussi POLITIQUE_CHANGEMENTS
 * (docs/decisions.md, « Nouvel accord à la politique »).
 */
export const POLITIQUE_VERSION = '2026-12-24';
/**
 * Ce qui change dans la version en vigueur, montré aux comptes qui avaient accepté une version antérieure, dans chaque
 * langue de l'interface (mêmes points, dans le même ordre).
 */
export const POLITIQUE_CHANGEMENTS: Readonly<Record<Locale, readonly string[]>> = {
  fr: [
    'Messages entre athlète et coach : ce qui est gardé, et le journal des accès de l’équipe.',
    'Bilans de récupération et alertes de santé : seulement avec un nouvel accord exprès ; votre coach ne voit que la durée moyenne de votre sommeil et ces alertes.',
    'Liste complète de ce qu’un coach voit, alertes d’entraînement comprises, et de ce qu’il ne voit pas.',
    'Clubs, challenges et événements, profil de coureur et second facteur ajoutés.',
    'Dans un club, vos nouvelles, vos réponses aux sorties et vos semaines avec une course partagée se montrent à ses membres ; ses notifications arrivent dans Mon espace, par courriel seulement si vous le demandez.',
    'Challenges collectifs ajoutés : le total additionne aussi les sorties privées, sans nom.',
    'Partenaires d’un challenge ajoutés : une marque ne lit que des totaux ; codes lus, tirages au sort et demandes de partenariat.',
    'Thème clair ou sombre gardé dans votre navigateur.',
  ],
  en: [
    'Athlete–coach messages: what is kept, and the log of team access.',
    'Recovery check-ins and health alerts: only with a new express consent; your coach only sees your average sleep duration and these alerts.',
    'Full list of what a coach sees, training alerts included, and what they do not see.',
    'Clubs, challenges and events, runner profile and second factor added.',
    'In a club, your posts, your replies to runs and your weeks with a shared run are shown to its members; its notifications arrive in My space, by email only if you ask for it.',
    'Group challenges added: the total also adds up private activities, without names.',
    'Partners of a challenge added: a brand only reads totals; codes read, draws and partnership requests.',
    'Light or dark theme kept in your browser.',
  ],
};
/**
 * Mot à écrire pour supprimer son compte, dans la langue de la page : le libellé du champ le donne, et l'action vérifie
 * le mot de la langue de la requête (celle de la page d'où vient le formulaire).
 */
export const MOTS_CONFIRMATION_SUPPRESSION: Readonly<Record<Locale, string>> = { fr: 'SUPPRIMER', en: 'DELETE' };

/** 3 à 24 caractères ASCII : lettres, chiffres, tiret et tiret bas ; début par une lettre ou un chiffre. */
export const PSEUDO_REGLE = /^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/;

/**
 * Pseudos réservés : aucun membre ne doit pouvoir laisser croire qu'il parle au nom du site ou du coach.
 * Liste à compléter au besoin, en minuscules, sans accents ni tirets : « ben-amor » et « Ben_Amor » sont refusés aussi.
 */
const PSEUDOS_RESERVES: ReadonlySet<string> = new Set([
  'alex',
  'alexandre',
  'admin',
  'administrateur',
  'administration',
  'support',
  'coach',
  'equipe',
  'assistant',
  'assistante',
  'moderation',
  'benamor',
  'alexandrebenamor',
]);

/** Le nom public et le précédent : un pseudo qui contient l'un d'eux passerait pour un compte officiel. */
export const NOMS_DU_SITE: readonly string[] = [MARQUE.split(' ')[0] ?? MARQUE, 'RUNAX'].map((nom) =>
  nom.toLowerCase(),
);

export function estPseudoReserve(pseudo: string): boolean {
  const compact = normaliserPseudo(pseudo).replace(/[-_]/g, '');
  return PSEUDOS_RESERVES.has(compact) || NOMS_DU_SITE.some((nom) => compact.includes(nom));
}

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

export function validerPseudo(brut: string, langue: Locale = defaultLocale): Resultat<string> {
  const t = getT(langue);
  const pseudo = brut.trim();
  if (!PSEUDO_REGLE.test(pseudo)) {
    return echec([{ champ: 'pseudo', message: t('account.errors.usernameFormat') }]);
  }
  if (estPseudoReserve(pseudo)) {
    return echec([{ champ: 'pseudo', message: t('account.errors.usernameReserved') }]);
  }
  return reussi(pseudo);
}

export function validerMotDePasse(brut: string, langue: Locale = defaultLocale): Resultat<string> {
  const t = getT(langue);
  const longueur = [...brut].length;
  if (longueur < MOT_DE_PASSE_MIN) {
    return echec([{ champ: 'motDePasse', message: t('account.errors.passwordTooShort', { min: MOT_DE_PASSE_MIN }) }]);
  }
  if (longueur > MOT_DE_PASSE_MAX) {
    return echec([{ champ: 'motDePasse', message: t('account.errors.passwordTooLong', { max: MOT_DE_PASSE_MAX }) }]);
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
  langue: Locale = defaultLocale,
): Resultat<InscriptionValidee> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];
  const pseudo = validerPseudo(entree.pseudo, langue);
  if (!pseudo.ok) erreurs.push(...pseudo.erreurs);
  const courriel = normaliserCourriel(entree.courriel);
  if (!courrielValide(courriel)) {
    erreurs.push({ champ: 'courriel', message: t('account.errors.invalidEmail') });
  }
  const motDePasse = validerMotDePasse(entree.motDePasse, langue);
  if (!motDePasse.ok) erreurs.push(...motDePasse.erreurs);
  const pays = paysChoisi(entree.pays, ages);
  if (!pays) {
    erreurs.push({ champ: 'pays', message: t('account.errors.country') });
  }
  const age = ageRevolu(entree.naissance, aujourdhui);
  if (age === null) {
    erreurs.push({ champ: 'naissance', message: t('account.errors.birthDate') });
  } else if (pays && age < pays.age) {
    erreurs.push({
      champ: 'naissance',
      message: t('account.errors.tooYoung', { age: pays.age, country: nomDuPays(pays, langue) }),
    });
  }
  if (!entree.politiqueAcceptee) {
    erreurs.push({ champ: 'politique', message: t('account.errors.policyRequired') });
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

export function validerConnexion(
  entree: { courriel: string; motDePasse: string },
  langue: Locale = defaultLocale,
): Resultat<ConnexionValidee> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];
  const courriel = normaliserCourriel(entree.courriel);
  if (!courrielValide(courriel)) {
    erreurs.push({ champ: 'courriel', message: t('account.errors.invalidEmail') });
  }
  const longueur = [...entree.motDePasse].length;
  if (longueur === 0 || longueur > MOT_DE_PASSE_MAX) {
    erreurs.push({ champ: 'motDePasse', message: t('account.errors.passwordMissing') });
  }
  if (erreurs.length > 0) return echec(erreurs);
  return reussi({ courriel, motDePasse: entree.motDePasse });
}

export function validerBiographie(brut: string, langue: Locale = defaultLocale): Resultat<string> {
  const texte = nettoyerTexte(brut, true);
  if ([...texte].length > BIOGRAPHIE_MAX) {
    return echec([
      { champ: 'biographie', message: getT(langue)('account.errors.bioTooLong', { max: BIOGRAPHIE_MAX }) },
    ]);
  }
  return reussi(texte);
}

export function confirmationSuppressionValide(brut: string, langue: Locale): boolean {
  return brut.trim() === MOTS_CONFIRMATION_SUPPRESSION[langue];
}

/**
 * Chemin où renvoyer une personne après la connexion. Seul un chemin interne est accepté,
 * pour qu'un lien piégé ne puisse pas envoyer ailleurs.
 */
function contientControle(valeur: string): boolean {
  for (const caractere of valeur) {
    const code = caractere.codePointAt(0) ?? 0;
    if (code < 32 || code === 127) return true;
  }
  return false;
}

function cheminInterne(valeur: string): boolean {
  const chemin = valeur.split('?')[0] ?? valeur;
  return chemin.startsWith('/') && !chemin.startsWith('//') && !chemin.includes('\\') && !contientControle(valeur);
}

export function suiteSure(brut: string, defaut = '/mon-espace'): string {
  const chemin = brut.trim();
  if (chemin.length === 0 || chemin.length > 200) return defaut;
  if (!cheminInterne(chemin)) return defaut;
  let decode = chemin;
  try {
    decode = decodeURIComponent(chemin);
  } catch {
    return defaut;
  }
  if (!cheminInterne(decode)) return defaut;
  return chemin;
}

/** Lien entre la connexion et l'inscription, qui garde la page à rouvrir ensuite ; rien à garder pour Mon espace. */
export function versAvecSuite(page: '/compte/connexion' | '/compte/inscription', suite: string): string {
  return suite === suiteSure('') ? page : `${page}?suite=${encodeURIComponent(suite)}`;
}

/** Vrai si le compte a accepté une autre version que celle en vigueur : son nouvel accord est demandé. */
export function politiqueAAccepter(versionAcceptee: string): boolean {
  return versionAcceptee !== POLITIQUE_VERSION;
}

/**
 * Où renvoyer la personne qui ouvre une page réservée aux membres ; null si elle peut la voir. Sans session : à la
 * connexion. Avec un accord à une version antérieure de la politique : à la page du nouvel accord, sauf pour les pages
 * qui restent ouvertes sans lui (`memeSansAccord` : export, suppression du compte, retrait d'un accord).
 */
export function renvoiPagePrivee(
  usager: { politiqueAJour: boolean } | null,
  suite: string,
  memeSansAccord = false,
): string | null {
  const retour = encodeURIComponent(suite);
  if (!usager) return `/compte/connexion?suite=${retour}`;
  if (!usager.politiqueAJour && !memeSansAccord) return `/compte/politique?suite=${retour}`;
  return null;
}
