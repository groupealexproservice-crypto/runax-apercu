/**
 * Consentement et révocation des connecteurs partenaires.
 * Retirer l’accès détruit les jetons. Garmin : le retrait publié côté fournisseur est DELETE user/registration,
 * appelé seulement si le connecteur est ouvert et qu’un jeton lisible existe.
 */
import { GARMIN_OAUTH, partenaireOuvert, type Partenaire } from './partenaires';
import { jetonLisible } from './jetons';
import { liaisonDe, retirerLiaison, type LiaisonPartenaire } from './stockage';
import type { FetchLike } from './oauth';

export function consentementActif(usagerId: string, partenaire: Partenaire): boolean {
  return liaisonDe(usagerId, partenaire)?.statut === 'active';
}

export async function retirerConsentement(
  usagerId: string,
  partenaire: Partenaire,
  instant: Date,
  env: Record<string, string | undefined> = process.env,
  fetchFn: FetchLike = fetch,
): Promise<LiaisonPartenaire | null> {
  const avant = liaisonDe(usagerId, partenaire);
  if (!avant) return null;
  if (partenaire === 'garmin' && avant.statut === 'active' && partenaireOuvert('garmin', env)) {
    const jeton = jetonLisible(avant.jetonAcces, env);
    if (jeton) {
      try {
        await fetchFn(GARMIN_OAUTH.retrait, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${jeton}` },
        });
      } catch {
        // Le retrait local a lieu même si Garmin ne répond pas : plus rien n’entre ensuite.
      }
    }
  }
  return retirerLiaison(usagerId, partenaire, 'personne', instant);
}

export function retirerDepuisSource(usagerId: string, partenaire: Partenaire, instant: Date): LiaisonPartenaire | null {
  return retirerLiaison(usagerId, partenaire, 'source', instant);
}
