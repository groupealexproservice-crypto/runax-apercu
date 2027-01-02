/**
 * Identification légale exigée dans le pied de page des courriels (décision D8).
 *
 * Les champs restent vides tant que le propriétaire ne les a pas fournis. Aucune valeur n’est inventée : un champ
 * absent s’affiche « à fournir » / « to be provided ». L’envoi réel (SMTP ou SES) est refusé tant que la raison
 * sociale, l’adresse et le NEQ ne sont pas tous renseignés.
 */
export const CHAMPS_IDENTITE_LEGALE = [
  'RUNAX_IDENTITE_RAISON_SOCIALE',
  'RUNAX_IDENTITE_ADRESSE',
  'RUNAX_IDENTITE_NEQ',
] as const;

export type ChampIdentiteLegale = (typeof CHAMPS_IDENTITE_LEGALE)[number];

export interface IdentiteLegale {
  raisonSociale: string | null;
  adresse: string | null;
  neq: string | null;
}

type Env = Record<string, string | undefined>;

const A_FOURNIR = {
  fr: 'à fournir',
  en: 'to be provided',
} as const;

function lireChamp(env: Env, nom: ChampIdentiteLegale): string | null {
  const brut = env[nom]?.trim();
  return brut ? brut : null;
}

/** Lit l’identité légale. Les champs absents restent null : rien n’est complété. */
export function lireIdentiteLegale(env: Env = process.env): IdentiteLegale {
  return {
    raisonSociale: lireChamp(env, 'RUNAX_IDENTITE_RAISON_SOCIALE'),
    adresse: lireChamp(env, 'RUNAX_IDENTITE_ADRESSE'),
    neq: lireChamp(env, 'RUNAX_IDENTITE_NEQ'),
  };
}

/** Vrai seulement si les trois champs sont fournis. */
export function identiteLegaleComplete(identite: IdentiteLegale = lireIdentiteLegale()): boolean {
  return identite.raisonSociale !== null && identite.adresse !== null && identite.neq !== null;
}

/** Noms des variables encore vides, pour le journal et les messages d’erreur. Jamais leur valeur. */
export function champsIdentiteManquants(identite: IdentiteLegale = lireIdentiteLegale()): ChampIdentiteLegale[] {
  const manquants: ChampIdentiteLegale[] = [];
  if (identite.raisonSociale === null) manquants.push('RUNAX_IDENTITE_RAISON_SOCIALE');
  if (identite.adresse === null) manquants.push('RUNAX_IDENTITE_ADRESSE');
  if (identite.neq === null) manquants.push('RUNAX_IDENTITE_NEQ');
  return manquants;
}

function afficher(valeur: string | null, langue: 'fr' | 'en'): string {
  return valeur ?? A_FOURNIR[langue];
}

/** Pied de page texte. Les champs manquants restent « à fournir ». */
export function piedLegalTexte(langue: 'fr' | 'en', identite: IdentiteLegale = lireIdentiteLegale()): string {
  if (langue === 'fr') {
    return [
      'Identification de l’expéditeur',
      `Raison sociale : ${afficher(identite.raisonSociale, 'fr')}`,
      `Adresse : ${afficher(identite.adresse, 'fr')}`,
      `NEQ : ${afficher(identite.neq, 'fr')}`,
      'Message transactionnel : il ne contient aucune offre commerciale.',
    ].join('\n');
  }
  return [
    'Sender identification',
    `Legal name: ${afficher(identite.raisonSociale, 'en')}`,
    `Address: ${afficher(identite.adresse, 'en')}`,
    `NEQ: ${afficher(identite.neq, 'en')}`,
    'Transactional message: it contains no commercial offer.',
  ].join('\n');
}

function echapper(texte: string): string {
  return texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Pied de page HTML, mêmes champs que le texte. */
export function piedLegalHtml(langue: 'fr' | 'en', identite: IdentiteLegale = lireIdentiteLegale()): string {
  const lignes = piedLegalTexte(langue, identite)
    .split('\n')
    .map((ligne) => `<div>${echapper(ligne)}</div>`)
    .join('');
  return `<hr style="border:none;border-top:1px solid #d0d4dc;margin:24px 0 12px" />${lignes}`;
}
