/**
 * Identification de la personne qui fait la requête, d'après son cookie de session.
 * Pages et actions passent toujours par ici : aucune donnée protégée ne sort sans cette vérification.
 */

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { config } from '@/lib/config';
import type { Vue } from '@/lib/domain/communaute';
import { stockageDeInstance } from './depots';
import { empreinteJeton, NOM_COOKIE } from './sessions';

export interface UsagerConnecte {
  id: string;
  pseudo: string;
  pseudoNormalise: string;
  courriel: string;
  estAdmin: boolean;
}

/** Les administrateurs sont désignés par RUNAX_ADMIN_EMAILS (adresses séparées par des virgules). */
export function estAdministrateur(courriel: string): boolean {
  return config.adminEmails.includes(courriel.trim().toLowerCase());
}

export function vueDe(usager: UsagerConnecte | null): Vue {
  return { usagerId: usager?.id ?? null, estAdmin: usager?.estAdmin ?? false };
}

export async function usagerCourant(): Promise<UsagerConnecte | null> {
  const jeton = (await cookies()).get(NOM_COOKIE)?.value;
  if (!jeton || jeton.length > 128) return null;
  const empreinte = empreinteJeton(jeton);
  const usager = await stockageDeInstance().lire(async (d) => {
    const session = await d.sessions.parEmpreinte(empreinte);
    if (!session || Date.parse(session.expireLe) <= Date.now()) return null;
    return d.usagers.parId(session.usagerId);
  });
  if (!usager) return null;
  return {
    id: usager.id,
    pseudo: usager.pseudo,
    pseudoNormalise: usager.pseudoNormalise,
    courriel: usager.courriel,
    estAdmin: estAdministrateur(usager.courriel),
  };
}

/** Pour une page protégée : sans session, renvoie à la connexion puis revient sur `suite`. */
export async function exigerUsager(suite: string): Promise<UsagerConnecte> {
  const usager = await usagerCourant();
  if (!usager) redirect(`/compte/connexion?suite=${encodeURIComponent(suite)}`);
  return usager;
}
