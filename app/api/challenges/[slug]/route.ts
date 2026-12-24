import { ficheApi, repondreChallenge } from '@/lib/serveur/api-challenges';

/** Un challenge publié : ses textes, ses semaines et son règlement, version par version. */
export async function GET(_requete: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  return repondreChallenge(params, (challenge) => ficheApi(challenge));
}
