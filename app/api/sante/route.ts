import { NextResponse } from 'next/server';
import { rapportSante } from '@/lib/serveur/sante';

export const dynamic = 'force-dynamic';

/**
 * Santé du serveur pour la surveillance de l'hébergeur : 200 quand l'application et le stockage répondent, 503
 * sinon. Aucune donnée, aucun secret ni détail dans la réponse ; la cause reste dans le journal du serveur.
 */
export async function GET(): Promise<Response> {
  const rapport = await rapportSante();
  return NextResponse.json(rapport, {
    status: rapport.etat === 'ok' ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
