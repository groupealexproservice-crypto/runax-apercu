import { jetonAGarder, jetonLisible } from '@/lib/integrations/jetons';
import { echangerCode, type FetchLike } from '@/lib/integrations/oauth';
import { GARMIN_OAUTH, partenaireOuvert } from '@/lib/integrations/partenaires';
import { enregistrerLiaison, prendreAttente } from '@/lib/integrations/stockage';

export const runtime = 'nodejs';

async function compteGarmin(jeton: string, fetchFn: FetchLike): Promise<string | null> {
  const reponse = await fetchFn(GARMIN_OAUTH.utilisateur, {
    method: 'GET',
    headers: { Authorization: `Bearer ${jeton}` },
  });
  if (!reponse.ok) return null;
  try {
    const json = (await reponse.json()) as { userId?: unknown };
    return typeof json.userId === 'string' && json.userId !== '' ? json.userId : null;
  } catch {
    return null;
  }
}

/** Retour OAuth Garmin. L’état est à usage unique. Le consentement n’est gardé qu’avec un identifiant API. */
export async function GET(requete: Request): Promise<Response> {
  if (!partenaireOuvert('garmin', process.env)) return new Response('Introuvable', { status: 404 });
  const url = new URL(requete.url);
  const code = url.searchParams.get('code') ?? '';
  const etat = url.searchParams.get('state') ?? '';
  if (code === '' || etat === '') return new Response('Autorisation incomplète', { status: 400 });
  const maintenant = new Date();
  const attente = prendreAttente(etat, maintenant);
  if (!attente || attente.partenaire !== 'garmin') return new Response('Autorisation refusée', { status: 400 });
  const jetons = await echangerCode('garmin', code, attente.verificateur, process.env);
  if (!jetons) return new Response('Autorisation refusée', { status: 400 });
  const compte = await compteGarmin(jetons.acces, fetch);
  if (!compte) return new Response('Autorisation refusée', { status: 400 });
  const jetonAcces = jetonAGarder(jetons.acces, process.env);
  if (jetonLisible(jetonAcces, process.env) === null) return new Response('Autorisation refusée', { status: 400 });
  enregistrerLiaison({
    usagerId: attente.usagerId,
    partenaire: 'garmin',
    compteExterne: compte,
    statut: 'active',
    consentementLe: maintenant.toISOString(),
    retireeLe: null,
    retireePar: null,
    jetonAcces,
    jetonRenouvellement: jetons.renouvellement === '' ? '' : jetonAGarder(jetons.renouvellement, process.env),
    expireLe: jetons.expireLe,
  });
  return Response.redirect(new URL('/mon-espace/connexions', url.origin), 302);
}
