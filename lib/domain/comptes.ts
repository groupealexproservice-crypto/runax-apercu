/**
 * Règles des comptes membres : courriel, pseudo, mot de passe, consentements.
 * Fonctions pures. Le hachage du mot de passe est dans lib/serveur, jamais ici. Les messages d'erreur sont dans
 * messages/*.json (section « account.errors ») ; chaque validation les rend dans la langue demandée, en français par
 * défaut.
 */

import { ANCIENNE_MARQUE, MARQUE } from '@/lib/ecosysteme/marque';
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
 * Version en vigueur de la politique de confidentialité et des conditions d'utilisation (date de leur texte), acceptée à
 * l'inscription. La changer redemande l'accord de chaque compte existant à sa prochaine visite : décrire alors aussi ce
 * qui change, en tête de POLITIQUE_CHANGEMENTS (docs/decisions.md, « Nouvel accord à la politique »).
 */
export const POLITIQUE_VERSION = '2026-12-27';
/**
 * Ce qui a changé à chaque version, de la plus récente à la plus ancienne, dans chaque langue de l'interface (mêmes
 * points, dans le même ordre). La page du nouvel accord ne montre que les versions que la personne n'a pas acceptées.
 */
export const POLITIQUE_CHANGEMENTS: readonly {
  version: string;
  points: Readonly<Record<Locale, readonly string[]>>;
}[] = [
  {
    version: '2026-12-27',
    points: {
      fr: [
        `La plateforme s’appelle maintenant ${MARQUE}. Ce nom ne change ni ce qui est gardé, ni qui le voit, ni vos droits.`,
        'Dans un club, vos nouvelles, vos réponses aux sorties et vos semaines avec une course partagée se montrent à ses membres.',
        'Les notifications de vos clubs et de vos challenges arrivent dans Mon espace, par courriel seulement si vous le demandez.',
        'Partenaires d’un challenge ajoutés : une marque ne lit que des totaux ; codes lus, tirages au sort et demandes de partenariat.',
        'Récap de course ajouté : il n’est pas gardé, et son image se dessine dans votre navigateur sans nous être envoyée.',
        'Vos chaussures ajoutées, si vous en décrivez : le nom de chaque paire et la paire portée à chaque sortie, vus de vous seulement.',
        'Indicateurs de l’équipe ajoutés : des nombres d’ensemble qui ne disent jamais de qui il s’agit, et dont rien n’est gardé.',
        'Stages ajoutés : si vous signalez votre intérêt, l’équipe voit votre pseudo, votre adresse courriel, la langue de la page et la date, jusqu’à votre retrait ou 90 jours après le stage.',
        'Quiz de l’Académie ajoutés : vos réponses et vos résultats sont gardés pour vous seulement, jusqu’à ce que vous les effaciez.',
        'Coach : la liste de ce qu’il lit pendant un suivi nomme aussi vos tests chronométrés, votre course visée et les séances que vous cochez au laboratoire de performance.',
      ],
      en: [
        `The platform is now called ${MARQUE}. This name changes neither what is kept, nor who sees it, nor your rights.`,
        'In a club, your posts, your replies to runs and your weeks with a shared run are shown to its members.',
        'Notifications from your clubs and challenges arrive in My space, by email only if you ask for it.',
        'Partners of a challenge added: a brand only reads totals; codes read, draws and partnership requests.',
        'Run recap added: it is not kept, and its image is drawn in your browser without being sent to us.',
        'Your shoes added, if you describe any: the name of each pair and the pair worn for each run, visible only to you.',
        'Team indicators added: overall numbers that never say who they are about, and none of which is kept.',
        'Training camps added: if you signal your interest, the team sees your username, your email address, the language of the page and the date, until you withdraw it or 90 days after the camp.',
        'Academy quizzes added: your answers and your results are kept for you only, until you erase them.',
        'Coach: the list of what they read during a follow-up also names your timed tests, your target race and the runs you tick in the performance lab.',
      ],
    },
  },
  {
    version: '2026-12-24',
    points: {
      fr: [
        'Messages entre athlète et coach : ce qui est gardé, et le journal des accès de l’équipe.',
        'Bilans de récupération et alertes de santé : seulement avec un nouvel accord exprès ; votre coach ne voit que la durée moyenne de votre sommeil et ces alertes.',
        'Liste complète de ce qu’un coach voit, alertes d’entraînement comprises, et de ce qu’il ne voit pas.',
        'Clubs, challenges et événements, profil de coureur et second facteur ajoutés.',
        'Challenges collectifs ajoutés : le total additionne aussi les sorties privées, sans nom.',
        'Thème clair ou sombre gardé dans votre navigateur.',
      ],
      en: [
        'Athlete–coach messages: what is kept, and the log of team access.',
        'Recovery check-ins and health alerts: only with a new express consent; your coach only sees your average sleep duration and these alerts.',
        'Full list of what a coach sees, training alerts included, and what they do not see.',
        'Clubs, challenges and events, runner profile and second factor added.',
        'Group challenges added: the total also adds up private activities, without names.',
        'Light or dark theme kept in your browser.',
      ],
    },
  },
];

/**
 * Ce qui a changé depuis la version acceptée par un compte. Une version inconnue ou illisible montre tout : mieux vaut
 * relire un point déjà accepté que d'en passer un sous silence.
 */
export function changementsDepuis(versionAcceptee: string, langue: Locale): string[] {
  const connue = POLITIQUE_CHANGEMENTS.findIndex(({ version }) => version === versionAcceptee);
  const nouvelles = connue === -1 ? POLITIQUE_CHANGEMENTS : POLITIQUE_CHANGEMENTS.slice(0, connue);
  return nouvelles.flatMap(({ points }) => points[langue]);
}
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

/** Le nom public et le précédent, à leur premier mot : un pseudo qui en contient un passerait pour un compte officiel. */
export const NOMS_DU_SITE: readonly string[] = [MARQUE, ANCIENNE_MARQUE].map((nom) =>
  (nom.split(' ')[0] ?? nom).toLowerCase(),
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

/** La plus longue adresse qu'une page écrit : un parcours complet, dans les allures selon le dénivelé. */
const LONGUEUR_SUITE_MAX = 300;

export function suiteSure(brut: string, defaut = '/mon-espace'): string {
  const chemin = brut.trim();
  if (chemin.length === 0 || chemin.length > LONGUEUR_SUITE_MAX) return defaut;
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
