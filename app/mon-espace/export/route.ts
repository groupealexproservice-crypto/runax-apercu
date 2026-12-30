import { NextResponse } from 'next/server';
import { telechargementSousPanne } from '@/lib/actions/telechargement';
import { dateDuJour } from '@/lib/domain/validation';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { usagerConnecte } from '@/lib/serveur/vue';

const ENTETES_SANS_CACHE = { 'Cache-Control': 'no-store' };

/**
 * Export des données du compte en JSON (droit d'accès, Loi 25). Réservé à la personne connectée, même si elle n'a pas
 * accepté la version en vigueur de la politique.
 */
export async function GET(): Promise<Response> {
  return telechargementSousPanne(async () => {
    const usager = await usagerConnecte();
    if (!usager) {
      return NextResponse.json({ erreur: 'Connexion requise.' }, { status: 401, headers: ENTETES_SANS_CACHE });
    }
    const donnees = await exporterDonnees(usager.id);
    const nom = `runax-mes-donnees-${usager.pseudoNormalise}-${dateDuJour(new Date())}.json`;
    return new NextResponse(JSON.stringify(donnees, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${nom}"`,
        ...ENTETES_SANS_CACHE,
      },
    });
  }, ['fr', 'en']);
}
