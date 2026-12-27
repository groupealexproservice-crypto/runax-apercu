/**
 * Lecture bornée du corps d'une requête. La taille annoncée ne suffit pas : elle peut mentir.
 * Dès que la limite est dépassée, le flux est annulé et rien n'est rendu.
 */

export const CORPS_WEBHOOK_MAX_OCTETS = 64 * 1024;

export async function lireCorpsBorne(requete: Request, maxOctets = CORPS_WEBHOOK_MAX_OCTETS): Promise<string | null> {
  const morceaux: Uint8Array[] = [];
  let taille = 0;
  const lecteur = requete.body?.getReader();
  while (lecteur) {
    const { done, value } = await lecteur.read();
    if (done) break;
    taille += value.byteLength;
    if (taille > maxOctets) {
      await lecteur.cancel();
      return null;
    }
    morceaux.push(value);
  }
  return Buffer.concat(morceaux).toString('utf8');
}
