import { refuser, repondre } from '@/lib/serveur/api-challenges';
import { pageClub } from '@/lib/serveur/clubs';

/**
 * Sorties à venir d'un club public (docs/api.md), telles qu'un visiteur les lit : titre, jour, annulation. Le lieu et
 * l'heure restent aux membres. Un club fermé répond comme un club qui n'existe pas.
 */
export async function GET(_requete: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const vue = await pageClub(null, (await params).slug);
  if (!vue) return refuser('introuvable', 404);
  return repondre({
    club: vue.club.slug,
    fuseau: vue.club.fuseau,
    evenements: vue.sorties.map(({ id, titre, debutLe, annulee }) => ({ id, titre, jour: debutLe, annule: annulee })),
  });
}
