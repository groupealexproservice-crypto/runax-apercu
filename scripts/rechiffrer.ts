/**
 * Changement de la clé des données (docs/sauvegardes.md, « Clé des données de santé ») :
 *
 *   npm run donnees:rechiffrer
 *
 * Clé perdue, seulement si aucune copie n'en existe : `npm run donnees:rechiffrer -- --cle-perdue <identifiant>` efface ce
 * qu'elle seule lisait, et retire les seconds facteurs qu'elle gardait.
 *
 * La nouvelle clé est dans RUNAX_CLE_DONNEES, l'ancienne dans RUNAX_CLE_DONNEES_ANCIENNES, comme pour le serveur. Aucune
 * donnée ni aucune clé n'est affichée. Interrompue, la commande se relance ; terminée, elle n'a plus rien à réécrire.
 * Avec PostgreSQL, le serveur peut rester en service ; avec le fichier JSON, l'arrêter avant.
 */
import { stockageDeInstance } from '@/lib/serveur/depots';
import { effacerIllisibles, renouvelerChiffrement } from '@/lib/serveur/rechiffrement';

async function principal(args: readonly string[]): Promise<void> {
  const [option, perdue] = args;
  if (args.length > 0 && (option !== '--cle-perdue' || perdue === undefined || args.length > 2)) {
    console.error('Utilisation : npm run donnees:rechiffrer [-- --cle-perdue <identifiant>]. Rien n’a été fait.');
    process.exitCode = 2;
    return;
  }
  const stockage = stockageDeInstance();
  try {
    if (perdue !== undefined) {
      const { valeurs, secondsFacteurs } = await effacerIllisibles(perdue, { stockage });
      console.log(`Clé ${perdue} perdue : ${valeurs} valeurs effacées, ${secondsFacteurs} seconds facteurs retirés.`);
      return;
    }
    const { cle, lues, reecrites } = await renouvelerChiffrement({ stockage });
    console.log(`Valeurs chiffrées lues : ${lues}. Réécrites avec la clé courante (${cle}) : ${reecrites}.`);
  } finally {
    await stockage.fermer();
  }
}

principal(process.argv.slice(2)).catch((erreur: unknown) => {
  // Le message d'une erreur ne contient ni clé, ni chaîne de connexion, ni valeur (coffre.ts, depots).
  console.error(erreur instanceof Error ? erreur.message : String(erreur));
  process.exitCode = 1;
});
