import { progressionApi, repondreChallenge } from '@/lib/serveur/api-challenges';

/** Le total du groupe et chaque semaine, à partir du nombre public de participants. */
export async function GET(_requete: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  return repondreChallenge(params, progressionApi);
}
