/**
 * Âge minimal pour créer un compte, selon le pays ou la région de résidence (conformité, C1).
 *
 * RUNAX ne prévoit pas d'accord parental : une personne plus jeune que l'âge fixé pour son pays ne peut pas créer de
 * compte. L'inscription demande le pays et la date de naissance sans annoncer l'âge exigé (filtre d'âge neutre) ; la
 * date sert seulement au calcul et n'est jamais conservée : le compte garde le pays et l'âge minimal appliqué. L'article 8 du RGPD laisse chaque État choisir cet âge entre 13 et 16 ans ; la Loi 25 exige l'accord d'un
 * parent avant 14 ans au Québec. Les valeurs ci-dessous sont des valeurs par défaut **à faire confirmer par le
 * juriste** (docs/a-confirmer.md). Elles se changent sans modifier le code :
 * - RUNAX_AGE_MINIMUM_PAR_PAYS : surcharges, par exemple « FR=15,US=16 » ;
 * - RUNAX_AGE_MINIMUM_AUTRES : âge pour un pays absent de la liste (16 par défaut, le plus protecteur).
 * Toute valeur hors de 13 à 16 ans, ou un code inconnu, arrête le serveur au démarrage.
 *
 * Fonctions pures : la configuration est passée en paramètre.
 */

export const AGE_MIN_PERMIS = 13;
export const AGE_MAX_PERMIS = 16;
/** Code du choix « Autre pays ». */
export const AUTRE_PAYS = 'AUTRE';
/** Âge appliqué aux comptes créés avant le choix du pays (case « J'ai 14 ans ou plus »). */
export const AGE_COMPTES_ANTERIEURS = 14;
/** Forme d'un code de pays gardé : même règle que la contrainte de la base (db/migrations/0003_conformite.sql). */
export const CODE_PAYS = /^(?:[A-Z]{2}(?:-[A-Z0-9]{1,3})?|AUTRE)$/;

export interface PaysInscription {
  /** Code ISO 3166-1 alpha-2, ou subdivision (CA-QC), ou AUTRE. */
  code: string;
  nom: string;
  age: number;
}

/**
 * Valeurs par défaut. Sources : lois nationales d'application de l'article 8 du RGPD (États de l'Union et de
 * l'EEE), UK GDPR, COPPA (États-Unis), Loi 25 (Québec) ; à jour à la connaissance de l'équipe en décembre 2026, à
 * vérifier par le juriste avant l'ouverture.
 */
const PAYS_PAR_DEFAUT: readonly PaysInscription[] = [
  { code: 'CA-QC', nom: 'Canada — Québec', age: 14 },
  { code: 'CA', nom: 'Canada — autre province ou territoire', age: 13 },
  { code: 'DE', nom: 'Allemagne', age: 16 },
  { code: 'AT', nom: 'Autriche', age: 14 },
  { code: 'BE', nom: 'Belgique', age: 13 },
  { code: 'BG', nom: 'Bulgarie', age: 14 },
  { code: 'CY', nom: 'Chypre', age: 14 },
  { code: 'HR', nom: 'Croatie', age: 16 },
  { code: 'DK', nom: 'Danemark', age: 13 },
  { code: 'ES', nom: 'Espagne', age: 14 },
  { code: 'EE', nom: 'Estonie', age: 13 },
  { code: 'US', nom: 'États-Unis', age: 13 },
  { code: 'FI', nom: 'Finlande', age: 13 },
  { code: 'FR', nom: 'France', age: 15 },
  { code: 'GR', nom: 'Grèce', age: 15 },
  { code: 'HU', nom: 'Hongrie', age: 16 },
  { code: 'IE', nom: 'Irlande', age: 16 },
  { code: 'IS', nom: 'Islande', age: 13 },
  { code: 'IT', nom: 'Italie', age: 14 },
  { code: 'LV', nom: 'Lettonie', age: 13 },
  { code: 'LI', nom: 'Liechtenstein', age: 16 },
  { code: 'LT', nom: 'Lituanie', age: 14 },
  { code: 'LU', nom: 'Luxembourg', age: 16 },
  { code: 'MT', nom: 'Malte', age: 13 },
  { code: 'NO', nom: 'Norvège', age: 13 },
  { code: 'NL', nom: 'Pays-Bas', age: 16 },
  { code: 'PL', nom: 'Pologne', age: 16 },
  { code: 'PT', nom: 'Portugal', age: 13 },
  { code: 'RO', nom: 'Roumanie', age: 16 },
  { code: 'GB', nom: 'Royaume-Uni', age: 13 },
  { code: 'SK', nom: 'Slovaquie', age: 16 },
  { code: 'SI', nom: 'Slovénie', age: 15 },
  { code: 'SE', nom: 'Suède', age: 13 },
  { code: 'CH', nom: 'Suisse', age: 16 },
  { code: 'CZ', nom: 'Tchéquie', age: 15 },
];

export class ErreurConfigurationAge extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErreurConfigurationAge';
  }
}

export interface ConfigurationAges {
  pays: readonly PaysInscription[];
  /** Âge pour « Autre pays ». */
  autres: number;
}

function ageValide(brut: string, contexte: string): number {
  if (!/^\d{1,2}$/.test(brut))
    throw new ErreurConfigurationAge(`${contexte} : « ${brut} » n'est pas un âge en années.`);
  const age = Number(brut);
  if (age < AGE_MIN_PERMIS || age > AGE_MAX_PERMIS) {
    throw new ErreurConfigurationAge(
      `${contexte} : ${age} ans est hors des bornes permises (${AGE_MIN_PERMIS} à ${AGE_MAX_PERMIS} ans).`,
    );
  }
  return age;
}

/** Lit la configuration des âges. Lève ErreurConfigurationAge si une valeur est invalide. */
export function lireConfigurationAges(env: Record<string, string | undefined>): ConfigurationAges {
  const surcharges = new Map<string, number>();
  const brut = env.RUNAX_AGE_MINIMUM_PAR_PAYS?.trim() ?? '';
  if (brut !== '') {
    for (const morceau of brut.split(',')) {
      const entree = morceau.trim();
      if (entree === '') continue;
      const [code = '', age = ''] = entree.split('=').map((partie) => partie.trim());
      const codeNormalise = code.toUpperCase();
      if (!PAYS_PAR_DEFAUT.some((pays) => pays.code === codeNormalise)) {
        throw new ErreurConfigurationAge(
          `RUNAX_AGE_MINIMUM_PAR_PAYS : pays « ${code} » inconnu (codes permis : ${PAYS_PAR_DEFAUT.map((p) => p.code).join(', ')}).`,
        );
      }
      surcharges.set(codeNormalise, ageValide(age, `RUNAX_AGE_MINIMUM_PAR_PAYS (${codeNormalise})`));
    }
  }
  const autresBrut = env.RUNAX_AGE_MINIMUM_AUTRES?.trim() ?? '';
  return {
    pays: PAYS_PAR_DEFAUT.map((pays) => ({ ...pays, age: surcharges.get(pays.code) ?? pays.age })),
    autres: autresBrut === '' ? AGE_MAX_PERMIS : ageValide(autresBrut, 'RUNAX_AGE_MINIMUM_AUTRES'),
  };
}

/** Choix proposés à l'inscription, dans l'ordre de la liste, « Autre pays » en dernier. */
export function choixDePays(config: ConfigurationAges): PaysInscription[] {
  return [...config.pays, { code: AUTRE_PAYS, nom: 'Autre pays', age: config.autres }];
}

/** Pays choisi, ou null si le code est inconnu. */
export function paysChoisi(code: string, config: ConfigurationAges): PaysInscription | null {
  return choixDePays(config).find((pays) => pays.code === code.trim().toUpperCase()) ?? null;
}

/** Âge le plus élevé plausible pour une date de naissance saisie. */
export const AGE_PLAUSIBLE_MAX = 120;

function dateCalendaire(texte: string): { annee: number; mois: number; jour: number } | null {
  const morceaux = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texte.trim());
  if (!morceaux) return null;
  const [annee, mois, jour] = [Number(morceaux[1]), Number(morceaux[2]), Number(morceaux[3])];
  const date = new Date(Date.UTC(annee, mois - 1, jour));
  const reelle = date.getUTCFullYear() === annee && date.getUTCMonth() === mois - 1 && date.getUTCDate() === jour;
  return reelle ? { annee, mois, jour } : null;
}

/**
 * Âge en années révolues le jour `aujourdhui` (dates « AAAA-MM-JJ »). Une personne née un 29 février a un an de plus le
 * 1er mars des années non bissextiles. Null si la date de naissance est invalide, future ou invraisemblable.
 */
export function ageRevolu(naissance: string, aujourdhui: string): number | null {
  const n = dateCalendaire(naissance);
  const a = dateCalendaire(aujourdhui);
  if (!n || !a) return null;
  let age = a.annee - n.annee;
  if (a.mois < n.mois || (a.mois === n.mois && a.jour < n.jour)) age -= 1;
  if (age < 0 || age > AGE_PLAUSIBLE_MAX) return null;
  return age;
}
