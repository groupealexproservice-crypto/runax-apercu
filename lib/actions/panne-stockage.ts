import type { T } from '@/lib/i18n/messages';
import { codeDe, ErreurAcquisitionPostgres, ErreurConnexionPostgres } from '@/lib/serveur/erreurs';
import { ErreurFichierDonneesIllisible } from '@/lib/serveur/stockage';
import type { EtatForm } from './formulaire';

/** Codes de panne de transport ou d'indisponibilité du serveur PostgreSQL. Pas les erreurs métier, d'authentification,
 * de requête SQL, de migration, de quarantaine ni de journal des révocations. */
const CODES_STOCKAGE_INDISPONIBLE = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EPIPE',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  '57P01',
  '57P02',
  '57P03',
  '08001',
  '08003',
  '08006',
  '53300',
]);

export function stockageIndisponible(erreur: unknown): boolean {
  return (
    erreur instanceof ErreurFichierDonneesIllisible ||
    erreur instanceof ErreurAcquisitionPostgres ||
    erreur instanceof ErreurConnexionPostgres ||
    (erreur instanceof Error && CODES_STOCKAGE_INDISPONIBLE.has(codeDe(erreur) ?? ''))
  );
}

/** Seule une panne reconnue rend les valeurs autorisées au formulaire ; un refus métier garde son chemin habituel.
 * Après une tentative d'écriture, la réponse peut avoir été perdue : jamais de rejeu automatique. */
export function etatPanneStockage(
  erreur: unknown,
  ecritureTentee: boolean,
  valeurs: Record<string, string>,
  t: T,
): EtatForm {
  if (!stockageIndisponible(erreur)) throw erreur;
  return {
    message: t(ecritureTentee ? 'forms.storageOutcomeUnknown' : 'forms.storageUnavailable'),
    valeurs,
  };
}
