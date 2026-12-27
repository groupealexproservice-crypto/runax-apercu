import { estConnecteur, lireEvenement, secretsDuConnecteur } from '@/lib/domain/connecteurs';
import { lireCorpsBorne } from '@/lib/serveur/corps-requete';
import { natureDe } from '@/lib/serveur/erreurs';
import { recevoirEvenement } from '@/lib/serveur/receptions';
import { signatureValide } from '@/lib/serveur/signature';

export const runtime = 'nodejs';

function jsonDe(corps: string): unknown {
  try {
    return JSON.parse(corps) as unknown;
  } catch {
    return null;
  }
}

/**
 * Messages d'un connecteur (docs/connecteurs.md). Fermé, il n'a pas d'adresse. Un message déjà reçu a la même réponse
 * qu'un nouveau : le fournisseur peut l'envoyer autant de fois qu'il veut.
 */
export async function POST(
  requete: Request,
  { params }: { params: Promise<{ fournisseur: string }> },
): Promise<Response> {
  const { fournisseur } = await params;
  const secrets = estConnecteur(fournisseur) ? secretsDuConnecteur(fournisseur, process.env) : [];
  if (!estConnecteur(fournisseur) || secrets.length === 0) return new Response('Introuvable', { status: 404 });
  const corps = await lireCorpsBorne(requete);
  if (corps === null) return new Response('Corps trop long', { status: 413 });
  const entete = requete.headers.get('x-connecteur-signature') ?? '';
  const maintenant = new Date();
  if (!secrets.some((secret) => signatureValide(secret, entete, corps, maintenant.getTime()))) {
    return new Response('Signature refusée', { status: 401 });
  }
  const evenement = lireEvenement(jsonDe(corps), maintenant);
  if (evenement === null) return new Response('Message illisible', { status: 400 });
  try {
    await recevoirEvenement(fournisseur, evenement);
  } catch (erreur) {
    console.error(`[connecteurs] message non gardé (${natureDe(erreur)}).`);
    return new Response('Réessayez plus tard', { status: 503, headers: { 'retry-after': '60' } });
  }
  return Response.json({ recu: true });
}
