/**
 * Exécuté une fois au démarrage du serveur Next.js : contrôles de configuration (lib/serveur/demarrage.ts), puis
 * tâches planifiées (lib/serveur/taches.ts : file des courriels, purges).
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { migrerBaseHebergee, verifierBaseAuDemarrage, verifierDemarrage } = await import('./lib/serveur/demarrage');
  verifierDemarrage();
  try {
    await migrerBaseHebergee();
  } catch (erreur) {
    console.error(
      `[démarrage] Migrations refusées : ${erreur instanceof Error ? erreur.message : String(erreur)}`,
    );
    process.exit(1);
  }
  await verifierBaseAuDemarrage();
  const { demarrerTaches, intervalleTaches } = await import('./lib/serveur/taches');
  const intervalle = intervalleTaches();
  if (intervalle === null) {
    console.info('[tâches] arrêtées (RUNAX_TACHES_INTERVALLE_S=0) : aucun courriel ne part depuis ce processus.');
    return;
  }
  demarrerTaches(intervalle);
}
