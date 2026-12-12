/**
 * Choix de témoins (Loi 25 et RGPD). Les catégories non essentielles sont refusées par défaut.
 * Le choix lui-même est conservé sur l'appareil : c'est un stockage strictement nécessaire.
 */
export const VERSION_CONSENTEMENT = 1;
export const CLE_CONSENTEMENT = 'runax.temoins';
/** Durée de validité d'un choix avant de le redemander (13 mois, usage courant au Québec et en UE). */
export const DUREE_VALIDITE_MS = 395 * 24 * 60 * 60 * 1000;

export type Categorie = 'mesure' | 'preferences';
export const categories: readonly Categorie[] = ['mesure', 'preferences'];

export interface Choix {
  readonly version: number;
  readonly date: string;
  readonly mesure: boolean;
  readonly preferences: boolean;
}

export function creerChoix(valeurs: Partial<Record<Categorie, boolean>>, maintenant: Date): Choix {
  return {
    version: VERSION_CONSENTEMENT,
    date: maintenant.toISOString(),
    mesure: valeurs.mesure === true,
    preferences: valeurs.preferences === true,
  };
}

export const toutRefuser = (maintenant: Date) => creerChoix({}, maintenant);
export const toutAccepter = (maintenant: Date) =>
  creerChoix({ mesure: true, preferences: true }, maintenant);

/** Lit un choix enregistré. Tout ce qui est invalide, ancien ou expiré vaut « pas de choix ». */
export function lireChoix(brut: string | null, maintenant: Date): Choix | null {
  if (!brut) return null;
  let donnees: unknown;
  try {
    donnees = JSON.parse(brut);
  } catch {
    return null;
  }
  if (typeof donnees !== 'object' || donnees === null) return null;
  const d = donnees as Record<string, unknown>;
  if (d['version'] !== VERSION_CONSENTEMENT || typeof d['date'] !== 'string') return null;
  const date = Date.parse(d['date']);
  if (Number.isNaN(date) || maintenant.getTime() - date > DUREE_VALIDITE_MS) return null;
  if (typeof d['mesure'] !== 'boolean' || typeof d['preferences'] !== 'boolean') return null;
  return {
    version: VERSION_CONSENTEMENT,
    date: d['date'],
    mesure: d['mesure'],
    preferences: d['preferences'],
  };
}

/** Une catégorie n'est autorisée que si un choix valide l'accepte explicitement. */
export function autorise(choix: Choix | null, categorie: Categorie): boolean {
  return choix !== null && choix[categorie];
}
