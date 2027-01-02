import { NextResponse } from 'next/server';
import { commitDeploye } from '@/lib/commit-deploye';
import { etatDuStockage } from '@/lib/serveur/sante';

export const dynamic = 'force-dynamic';

/**
 * Santé du serveur pour la surveillance de l'hébergeur : 200 et « ok » quand le stockage répond, 503 et
 * « indisponible » sinon. `commit` est le SHA servi (40 caractères) ou `null` s’il n’est pas connu.
 * Aucune autre donnée ; la cause d’une panne reste dans le journal du serveur.
 */
export async function GET(): Promise<Response> {
  const etat = await etatDuStockage();
  return NextResponse.json(
    { etat, commit: commitDeploye() },
    { status: etat === 'ok' ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
