/** Copie entière d'un stockage de test vers un autre, sans passer par une sauvegarde chiffrée. */
import type { Stockage } from '@/lib/serveur/depots';
import { importerDonnees as importer } from '@/lib/serveur/migration/transfert';
import { donneesVides } from '@/lib/serveur/modele';

/** Les collections que les tests du journal des révocations utilisent. */
export async function exporterDonneesDe(stockage: Stockage) {
  return stockage.lire(async (d) => {
    const ids = await d.usagers.identifiants();
    const consentements = (await Promise.all(ids.map((id) => d.consentements.de(id)))).flat();
    return {
      ...donneesVides(),
      usagers: await d.usagers.parIds(ids),
      consentements,
      revocations: await d.revocations.liste(),
    };
  });
}

export async function importerDonnees(
  stockage: Stockage,
  donnees: Awaited<ReturnType<typeof exporterDonneesDe>>,
): Promise<void> {
  await stockage.transaction((d) => importer(d, donnees));
}
