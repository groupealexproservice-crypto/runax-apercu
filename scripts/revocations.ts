/**
 * Journal des révocations (SEC-P0-B). Conception et limites : docs/operations/sec-p0b-journal-revocations.md.
 *
 *   npm run revocations -- etat                     compare la base et son témoin, et dit jusqu'à quand les retraits sont prouvés
 *   npm run revocations -- copier --vers <dossier>  copie les entrées chiffrées hors de l'hébergement
 *   npm run revocations -- verifier --de <dossier>  une copie se lit-elle avec cette clé ? Sans base, sans rien écrire
 *   npm run revocations -- resoudre                 après un arrêt au milieu d'un retrait, sans effet sur une base ancienne
 *   npm run revocations -- reparer                  réécrit au témoin ce qu'il a perdu et que la base possède encore
 *   npm run revocations -- apres-arret --depuis <instant UTC>
 *                                                   après un arrêt plus long que l'âge permis de l'ancre : date le journal, affiche
 *                                                   la nouvelle ancre. Jamais pour une base restaurée (quarantaine)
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

const COMMANDES_DE_BASE = ['etat', 'resoudre', 'reparer', 'apres-arret'];
const [commande, option, valeur] = process.argv.slice(2);

function instant(nom: string): Date {
  const lisible = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/.test(valeur ?? '');
  if (option !== nom || !lisible || Number.isNaN(Date.parse(valeur!))) {
    throw new ErreurConfigurationRevocations(`Indiquez ${nom} <instant UTC>, comme 2026-12-28T10:00:00Z.`);
  }
  return new Date(valeur!);
}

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
  } else if (COMMANDES_DE_BASE.includes(commande ?? '')) {
    const arret = commande === 'apres-arret' ? instant('--depuis') : null;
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
      const { refus, prouveJusquA } = arret
        ? { refus: await stockage.daterApresArret(arret), prouveJusquA: null }
        : await stockage.examiner();
      if (refus !== null) {
        console.log(`Refus : ${refus}`);
        process.exitCode = 1;
      } else if (arret) {
        console.log(
          'Journal daté. Copiez la ligne ci-dessus, entière, dans RUNAX_REVOCATIONS_ANCRE et hors de l’hébergement.',
        );
      } else {
        console.log('La base et son témoin concordent.');
        console.log(
          prouveJusquA === null
            ? '  Aucune ancre dans les réglages : rien ne prouve encore que ce journal est entier.'
            : `  Retraits prouvés jusqu’à ${prouveJusquA}, heure de l’ancre. Après, il peut en manquer.`,
        );
      }
    } finally {
      await stockage.fermer();
    }
  } else {
    throw new ErreurConfigurationRevocations(
      'Commande attendue : etat, copier, verifier, resoudre, reparer ou apres-arret.',
    );
  }
} catch (erreur) {
  // Le message d'une erreur quelconque peut citer une valeur : seul son nom est affiché.
  const texte =
    erreur instanceof ErreurConfigurationRevocations ? erreur.message : erreur instanceof Error ? erreur.name : '';
  console.error(`Refus : ${texte}`);
  process.exitCode = 1;
}
