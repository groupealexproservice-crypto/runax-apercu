/**
 * Flux OAuth des partenaires. Garmin : PKCE selon la spécification publiée.
 * COROS : aucune URL n’est inventée ; le flux refuse de partir tant que RUNAX_COROS_URL_* sont vides.
 */
import { createHash, randomBytes } from 'node:crypto';
import { lireConfigPartenaire, partenaireOuvert, type ConfigPartenaire, type Partenaire } from './partenaires';
import { jetonAGarder } from './jetons';
import { enregistrerLiaison, garderAttente, prendreAttente, type LiaisonPartenaire } from './stockage';

export interface DepartOauth {
  url: string;
  etat: string;
}

function base64url(octets: Buffer): string {
  return octets.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function creerPkce(): { verificateur: string; defi: string } {
  const verificateur = base64url(randomBytes(32));
  const defi = base64url(createHash('sha256').update(verificateur).digest());
  return { verificateur, defi };
}

export function urlAutorisation(config: ConfigPartenaire, etat: string, defi: string): string {
  const url = new URL(config.urlAutorisation);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', config.clientId);
  url.searchParams.set('redirect_uri', config.redirectUri);
  url.searchParams.set('state', etat);
  url.searchParams.set('code_challenge', defi);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

export function commencerOauth(
  usagerId: string,
  partenaire: Partenaire,
  maintenant: Date,
  env: Record<string, string | undefined> = process.env,
): DepartOauth | null {
  if (!partenaireOuvert(partenaire, env)) return null;
  const config = lireConfigPartenaire(partenaire, env);
  const { verificateur, defi } = creerPkce();
  const etat = base64url(randomBytes(24));
  garderAttente({ etat, usagerId, partenaire, verificateur, creeLe: maintenant.toISOString() });
  return { url: urlAutorisation(config, etat, defi), etat };
}

export interface ReponseJeton {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_in?: unknown;
}

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

async function lireJson(reponse: Response): Promise<ReponseJeton | null> {
  try {
    return (await reponse.json()) as ReponseJeton;
  } catch {
    return null;
  }
}

export async function echangerCode(
  partenaire: Partenaire,
  code: string,
  verificateur: string,
  env: Record<string, string | undefined> = process.env,
  fetchFn: FetchLike = fetch,
): Promise<{ acces: string; renouvellement: string; expireLe: string } | null> {
  const config = lireConfigPartenaire(partenaire, env);
  const corps = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: config.clientId,
    client_secret: config.clientSecret,
    code,
    code_verifier: verificateur,
    redirect_uri: config.redirectUri,
  });
  const reponse = await fetchFn(config.urlJeton, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: corps,
  });
  if (!reponse.ok) return null;
  const json = await lireJson(reponse);
  if (!json || typeof json.access_token !== 'string' || json.access_token === '') return null;
  const duree = typeof json.expires_in === 'number' && Number.isFinite(json.expires_in) ? json.expires_in : 0;
  return {
    acces: json.access_token,
    renouvellement: typeof json.refresh_token === 'string' ? json.refresh_token : '',
    expireLe: new Date(Date.now() + Math.max(0, duree - 600) * 1000).toISOString(),
  };
}

export async function terminerOauth(
  partenaire: Partenaire,
  code: string,
  etat: string,
  compteExterne: string,
  maintenant: Date,
  env: Record<string, string | undefined> = process.env,
  fetchFn: FetchLike = fetch,
): Promise<LiaisonPartenaire | null> {
  if (!partenaireOuvert(partenaire, env) || code === '' || etat === '' || compteExterne === '') return null;
  const attente = prendreAttente(etat, maintenant);
  if (!attente || attente.partenaire !== partenaire) return null;
  const jetons = await echangerCode(partenaire, code, attente.verificateur, env, fetchFn);
  if (!jetons) return null;
  const liaison: LiaisonPartenaire = {
    usagerId: attente.usagerId,
    partenaire,
    compteExterne,
    statut: 'active',
    consentementLe: maintenant.toISOString(),
    retireeLe: null,
    retireePar: null,
    jetonAcces: jetonAGarder(jetons.acces, env),
    jetonRenouvellement: jetons.renouvellement === '' ? '' : jetonAGarder(jetons.renouvellement, env),
    expireLe: jetons.expireLe,
  };
  enregistrerLiaison(liaison);
  return liaison;
}
