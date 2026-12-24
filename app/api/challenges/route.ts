import { carteApi, phaseDemandee, refuser, repondre } from '@/lib/serveur/api-challenges';
import { catalogueCampagnes } from '@/lib/serveur/campagnes';

/** Challenges publiés, avec ?phase=en-cours, a-venir ou terminee pour n'en garder qu'une partie. */
export async function GET(requete: Request): Promise<Response> {
  const phase = phaseDemandee(requete);
  if (phase === undefined) return refuser('phase', 400);
  const challenges = await catalogueCampagnes();
  return repondre({
    challenges: challenges.filter((c) => phase === null || c.phase === phase).map((c) => carteApi(c)),
  });
}
