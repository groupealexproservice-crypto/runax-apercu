/**
 * Révocation de toutes les sessions, en cas d'incident de confidentialité
 * (docs/procedures/incidents-confidentialite.md, section « Contenir »).
 *
 *   npm run sessions:revoquer -- --toutes
 *
 * Le stockage est celui du serveur : RUNAX_STOCKAGE et RUNAX_DATABASE_URL, ou le fichier de RUNAX_DATA_DIR. Chaque
 * personne devra se reconnecter ; rien d'autre n'est modifié et aucune donnée n'est affichée. Avec le fichier JSON,
 * arrêter le serveur avant : il partage le fichier sans verrou entre processus. Avec PostgreSQL, il peut rester en
 * service.
 */
import { stockageDeInstance } from '@/lib/serveur/depots';
import { revoquerToutesLesSessions } from '@/lib/serveur/equipe';

async function principal(args: readonly string[]): Promise<void> {
  const [commande, ...options] = args;
  if (commande !== 'revoquer') {
    console.error('Commande inconnue. Utilisation : npm run sessions:revoquer -- --toutes');
    process.exitCode = 2;
    return;
  }
  if (!options.includes('--toutes')) {
    console.error(
      'Ajoutez --toutes pour confirmer : toutes les sessions de tous les comptes seront fermées. Rien n’a été fait.',
    );
    process.exitCode = 2;
    return;
  }
  const stockage = stockageDeInstance();
  try {
    const nombre = await revoquerToutesLesSessions({ stockage });
    console.log(`Sessions fermées : ${nombre} (stockage ${stockage.type}). Chaque personne devra se reconnecter.`);
  } finally {
    await stockage.fermer();
  }
}

principal(process.argv.slice(2)).catch((erreur: unknown) => {
  // Le message d'une erreur de configuration ne contient jamais la chaîne de connexion (lib/serveur/depots).
  console.error(erreur instanceof Error ? erreur.message : String(erreur));
  process.exitCode = 1;
});
