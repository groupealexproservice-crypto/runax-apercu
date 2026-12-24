/**
 * Identification de la personne qui fait la requête, d'après son cookie de session.
 * Pages et actions passent toujours par ici : aucune donnée protégée ne sort sans cette vérification.
 *
 * Un compte qui a accepté une version antérieure de la politique de confidentialité reste connecté, mais
 * `usagerCourant()` ne le reconnaît plus tant qu'il n'a pas accepté la version en vigueur : seules les pages et
 * actions qui servent ses droits (page du nouvel accord, export, suppression du compte, retrait d'un accord) passent
 * par `usagerConnecte()`.
 */

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { config } from '@/lib/config';
import type { Vue } from '@/lib/domain/communaute';
import { politiqueAAccepter, renvoiPagePrivee } from '@/lib/domain/comptes';
import { adresseDansLaLangue } from '@/lib/i18n/serveur';
import { stockageDeInstance } from './depots';
import { empreinteJeton, NOM_COOKIE } from './sessions';

export interface UsagerConnecte {
  id: string;
  pseudo: string;
  pseudoNormalise: string;
  courriel: string;
  estAdmin: boolean;
  /** Faux tant que le compte n'a pas accepté la version en vigueur de la politique de confidentialité. */
  politiqueAJour: boolean;
  /** Vrai une fois le lien de confirmation ouvert : certains gestes l'exigent (lib/serveur/securite-compte.ts). */
  adresseConfirmee: boolean;
}

/**
 * Les administrateurs sont désignés par RUNAX_ADMIN_EMAILS (adresses séparées par des virgules), et seulement une fois
 * l'adresse confirmée : un compte créé avec l'adresse de l'équipe par quelqu'un qui n'en reçoit pas les courriels n'a
 * aucun droit.
 */
export function estAdministrateur(courriel: string, courrielVerifieLe: string | null): boolean {
  return courrielVerifieLe !== null && config.adminEmails.includes(courriel.trim().toLowerCase());
}

export function vueDe(usager: UsagerConnecte | null): Vue {
  return { usagerId: usager?.id ?? null, estAdmin: usager?.estAdmin ?? false };
}

/**
 * Personne connectée, qu'elle ait accepté ou non la version en vigueur de la politique. Réservé à ce qui doit rester
 * ouvert sans ce nouvel accord : la page d'acceptation, l'export, la suppression du compte, le retrait d'un accord.
 */
export async function usagerConnecte(): Promise<UsagerConnecte | null> {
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
    estAdmin: estAdministrateur(usager.courriel, usager.courrielVerifieLe),
    politiqueAJour: !politiqueAAccepter(usager.politiqueVersion),
    adresseConfirmee: usager.courrielVerifieLe !== null,
  };
}

/** Personne connectée qui a accepté la version en vigueur de la politique ; null sinon. */
export async function usagerCourant(): Promise<UsagerConnecte | null> {
  const usager = await usagerConnecte();
  return usager?.politiqueAJour ? usager : null;
}

/**
 * Pour une page protégée : sans session, renvoie à la connexion ; sans accord à la politique en vigueur, renvoie à la
 * page du nouvel accord, sauf avec `memeSansAccord`. Revient ensuite sur `suite`.
 */
export async function exigerUsager(suite: string, options?: { memeSansAccord?: boolean }): Promise<UsagerConnecte> {
  const usager = await usagerConnecte();
  const renvoi = renvoiPagePrivee(usager, suite, options?.memeSansAccord ?? false);
  // La connexion et le nouvel accord s'ouvrent dans la langue de la page demandée, s'ils y sont traduits.
  if (renvoi !== null || usager === null) redirect(await adresseDansLaLangue(renvoi ?? '/compte/connexion'));
  return usager;
}
