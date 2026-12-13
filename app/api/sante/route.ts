import { NextResponse } from 'next/server';
import { etatDuStockage } from '@/lib/serveur/sante';

export const dynamic = 'force-dynamic';

/**
 * Santé du serveur pour la surveillance de l'hébergeur : 200 et « ok » quand le stockage répond, 503 et
 * « indisponible » sinon. Aucune donnée ni détail dans la réponse ; la cause reste dans le journal du serveur.
 */
export async function GET(): Promise<Response> {
  const etat = await etatDuStockage();
  return NextResponse.json({ etat }, { status: etat === 'ok' ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
