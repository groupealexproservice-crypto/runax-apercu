/**
 * Charge les données de démonstration dans un stockage vide (scripts/donnees-demonstration.ts) :
 *
 *   npm run demonstration
 *
 * Le stockage est celui du serveur : RUNAX_STOCKAGE et RUNAX_DATABASE_URL, ou le fichier de RUNAX_DATA_DIR. Avec le
 * fichier JSON, arrêter le serveur avant. Refusé sur un site ouvert à l'indexation, ou dès qu'un compte existe.
 */
import { config } from '@/lib/config';
import { stockageDeInstance } from '@/lib/serveur/depots';
import { chargerDemonstration } from './donnees-demonstration';

async function principal(): Promise<void> {
  if (config.indexable) {
    throw new Error('Ce site est ouvert à l’indexation (NEXT_PUBLIC_INDEXABLE) : pas de démonstration ici.');
  }
  const stockage = stockageDeInstance();
  try {
    const { comptes, motDePasse, adresses } = await chargerDemonstration({ stockage });
    console.log(`Démonstration chargée (stockage ${stockage.type}).`);
    console.log(`Pages : /challenges, /clubs, ${adresses.join(', ')}`);
    console.log(`Compte d’exemple : ${comptes[0]} (${comptes.length} comptes au total)`);
    console.log(`Marque d’exemple : ${comptes.at(-2)}, son espace est à /mon-espace/partenaire`);
    console.log(`Équipe : ${comptes.at(-1)}, à ajouter à RUNAX_ADMIN_EMAILS pour ouvrir /administration/challenges`);
    console.log(`Mot de passe commun, affiché cette seule fois : ${motDePasse}`);
  } finally {
    await stockage.fermer();
  }
}

principal().catch((erreur: unknown) => {
  // Le message d'une erreur de configuration ne contient jamais la chaîne de connexion (lib/serveur/depots).
  console.error(erreur instanceof Error ? erreur.message : String(erreur));
  process.exitCode = 1;
});
