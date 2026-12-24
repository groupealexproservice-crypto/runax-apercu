/**
 * Envoie un message signé au connecteur d'essai d'un serveur lancé sur cette machine (docs/connecteurs.md) :
 *
 *   npm run connecteur:essai -- --compte essai-0a1b2c3d4e5f --km 5,2 --minutes 26
 *   npm run connecteur:essai -- --compte … --repeter 10            le même message, dix fois en même temps
 *   npm run connecteur:essai -- --compte … --geste suppression      l'activité est supprimée chez le fournisseur
 *
 * Le secret vient de RUNAX_CONNECTEUR_ESSAI_SECRET, le même que celui du serveur ; il n'est jamais affiché.
 */
import { secretsDuConnecteur } from '@/lib/domain/connecteurs';
import { signer } from '@/lib/serveur/signature';
import { composer, lireDemande } from './message-essai';

async function principal(): Promise<void> {
  const maintenant = new Date();
  const demande = lireDemande(process.argv.slice(2), maintenant);
  const [secret] = secretsDuConnecteur('essai', process.env);
  if (secret === undefined) {
    throw new Error('Connecteur d’essai fermé : RUNAX_CONNECTEUR_ESSAI_SECRET manque, ou cet environnement le refuse.');
  }
  const corps = JSON.stringify(composer(demande, maintenant));
  const signature = signer(secret, corps, maintenant.getTime());
  const reponses = await Promise.all(
    Array.from({ length: demande.repeter }, () =>
      fetch(demande.adresse, { method: 'POST', body: corps, headers: { 'x-connecteur-signature': signature } }),
    ),
  );
  for (const reponse of reponses) console.log(`${reponse.status} ${await reponse.text()}`);
  if (reponses.some((reponse) => !reponse.ok)) process.exitCode = 1;
}

principal().catch((erreur: unknown) => {
  console.error(erreur instanceof Error ? erreur.message : String(erreur));
  process.exitCode = 1;
});
