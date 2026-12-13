/** Exécuté une fois au démarrage du serveur Next.js : contrôles de configuration (lib/serveur/demarrage.ts). */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { verifierBaseAuDemarrage, verifierDemarrage } = await import('./lib/serveur/demarrage');
  verifierDemarrage();
  await verifierBaseAuDemarrage();
}
