/**
 * Journal des révocations (SEC-P0-B). Conception et limites : docs/operations/sec-p0b-journal-revocations.md.
 *
 *   npm run revocations -- etat                     compare la base et son témoin, sans rien écrire
 *   npm run revocations -- copier --vers <dossier>  copie les entrées chiffrées hors de l'hébergement
 *   npm run revocations -- verifier --de <dossier>  une copie se lit-elle avec cette clé ? Sans base, sans rien écrire
 *   npm run revocations -- resoudre                 après un arrêt au milieu d'un retrait, sans effet sur une base ancienne
 *   npm run revocations -- reparer                  réécrit au témoin ce qu'il a perdu et que la base possède encore
 *
 * Mêmes variables que l'application : stockage, RUNAX_REVOCATIONS_CLE, RUNAX_REVOCATIONS_DOSSIER. Ni clé, ni
 * identifiant, ni chaîne de connexion ne sont affichés.
 */
import path from 'node:path';
import { stockageDeInstance } from '@/lib/serveur/depots';
import { ErreurConfigurationRevocations, lireConfigurationRevocations } from '@/lib/serveur/revocations/configuration';
import { estJournalise } from '@/lib/serveur/revocations/stockage';
import { ligneAncre } from '@/lib/serveur/revocations/ancres';
import { defautsDeSuite, deriverCles } from '@/lib/serveur/revocations/journal';
import { copierTemoin, creerTemoinDossier } from '@/lib/serveur/revocations/temoin';

const [commande, option, valeur] = process.argv.slice(2);
try {
  const configuration = lireConfigurationRevocations();
  if (configuration === null) {
    throw new ErreurConfigurationRevocations('RUNAX_REVOCATIONS_CLE et RUNAX_REVOCATIONS_DOSSIER sont absentes.');
  }
  if (commande === 'copier') {
    if (option !== '--vers' || !valeur) throw new ErreurConfigurationRevocations('Indiquez --vers <dossier>.');
    const cles = deriverCles(configuration.cle, configuration.precedentes);
    const bilan = await copierTemoin(configuration.dossier, path.resolve(valeur), cles);
    const { copies, desaccords, illisibles, disparues } = bilan;
    console.log(
      `Copie : ${copies} entrée(s) ajoutée(s), ${desaccords.length} en désaccord, ` +
        `${illisibles.length} illisible(s) à la source, ${disparues.length} disparue(s) de la source.`,
    );
    if (desaccords.length + illisibles.length + disparues.length > 0) process.exitCode = 1;
  } else if (commande === 'verifier') {
    if (option !== '--de' || !valeur) throw new ErreurConfigurationRevocations('Indiquez --de <dossier>.');
    const cles = deriverCles(configuration.cle, configuration.precedentes);
    const lecture = await creerTemoinDossier(path.resolve(valeur), cles).toutLire();
    const defauts = [
      ...lecture.illisibles.map((n) => `entrée ${n} : illisible`),
      ...defautsDeSuite(cles, lecture.entrees),
      ...(lecture.confirme > (lecture.entrees.at(-1)?.numero ?? 0) ? ['dernières entrées confirmées disparues'] : []),
    ];
    const fin = lecture.entrees.at(-1);
    if (!fin) defauts.push('copie vide');
    for (const defaut of defauts.slice(0, 20)) console.log(`  motif : ${defaut}`);
    console.log(defauts.length === 0 ? 'Copie lisible, suite entière.' : 'Copie inutilisable comme preuve.');
    if (fin && defauts.length === 0) {
      console.log(`  ${lecture.entrees.length} entrée(s), la dernière du ${fin.le}. Ce qui a suivi n’est pas ici.`);
      console.log(`  À comparer avec l’ancre gardée ailleurs : ${ligneAncre(fin)}`);
    }
    if (defauts.length > 0) process.exitCode = 1;
  } else if (commande === 'etat' || commande === 'resoudre' || commande === 'reparer') {
    const stockage = stockageDeInstance();
    if (!estJournalise(stockage)) throw new ErreurConfigurationRevocations('Journal non configuré.');
    try {
      if (commande === 'resoudre') {
        const repris = await stockage.resoudre();
        console.log(
          repris ? 'Un retrait interrompu a été repris et appliqué.' : 'Aucun retrait interrompu à reprendre.',
        );
      }
      if (commande === 'reparer') console.log(`Témoin : ${await stockage.reparer()} entrée(s) réécrite(s).`);
      const raison = await stockage.controler();
      console.log(raison === null ? 'La base et son témoin concordent.' : `Refus : ${raison}`);
      if (raison !== null) process.exitCode = 1;
    } finally {
      await stockage.fermer();
    }
  } else {
    throw new ErreurConfigurationRevocations('Commande attendue : etat, copier, verifier, resoudre ou reparer.');
  }
} catch (erreur) {
  // Le message d'une erreur quelconque peut citer une valeur : seul son nom est affiché.
  const texte =
    erreur instanceof ErreurConfigurationRevocations ? erreur.message : erreur instanceof Error ? erreur.name : '';
  console.error(`Refus : ${texte}`);
  process.exitCode = 1;
}
