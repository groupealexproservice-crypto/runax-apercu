/**
 * Journal des révocations (SEC-P0-B). Conception et limites : docs/operations/sec-p0b-journal-revocations.md.
 *
 *   npm run revocations -- etat [--alerter [--toutes-les 15]]
 *                                                   compare la base et son témoin, et dit jusqu'à quand les retraits sont prouvés
 *                                                   et le démarrage accepté. --alerter, planifié à côté du serveur : un courriel à
 *                                                   l'équipe si le prochain démarrage sera refusé, ou dans la dernière heure de
 *                                                   l'ancre. --toutes-les dit la cadence du planificateur, en minutes
 *   npm run revocations -- copier --vers <dossier>  copie les entrées chiffrées hors de l'hébergement
 *   npm run revocations -- verifier --de <dossier> [--ancre "<ligne>" | --journal <fichier>]
 *                                                   ce qu'une copie prouve, et jusqu'à quand. Sans base, sans rien écrire : la clé suffit.
 *                                                   Code 0 seulement si une ancre récente s'y retrouve
 *   npm run revocations -- resoudre                 après un arrêt au milieu d'un retrait, sans effet sur une base ancienne
 *   npm run revocations -- reparer                  réécrit au témoin ce qu'il a perdu et que la base possède encore
 *   npm run revocations -- apres-arret --depuis <instant UTC>
 *                                                   après un arrêt plus long que l'âge permis de l'ancre : date le journal, affiche
 *                                                   la nouvelle ancre. Jamais pour une base restaurée (quarantaine)
 *   npm run revocations -- generer-cle              tire une clé d'essai de 32 octets ; l'affiche une fois, ne l'écrit pas
 *   npm run revocations -- rotation-essai --gardien-a <id> --gardien-b <id> [--journal-acces <fichier>]
 *                                                   rotation simulée K1 → K2, clés de test, hors dépôt
 *   npm run revocations -- purger --de <dossier> --essai --gardien-a <id> --gardien-b <id>
 *                         [--copies <fichier>] [--ancre "<ligne>"] [--appliquer] [--finalite-levee-essai]
 *                         [--journal-acces <fichier>]
 *                                                   purge d'essai après 35 jours au total (30 + 5). Sans --appliquer, simulation.
 *                                                   Aucune durée validée. Dossier synthetique seulement.
 *
 * Mêmes variables que l'application : stockage, RUNAX_REVOCATIONS_CLE, RUNAX_REVOCATIONS_DOSSIER. Ni clé, ni
 * identifiant, ni chaîne de connexion ne sont affichés, sauf `generer-cle`, qui n'écrit rien.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { creerEnvoiCourriel, ErreurEnvoiCourriel } from '@/lib/serveur/courriel';
import { ErreurConfigurationCourriel, lireConfigurationCourriel } from '@/lib/serveur/courriel/configuration';
import { stockageDeInstance } from '@/lib/serveur/depots';
import {
  ErreurConfigurationRevocations,
  lireConfigurationRevocations,
  type ConfigurationRevocations,
} from '@/lib/serveur/revocations/configuration';
import { estJournalise, type Examen } from '@/lib/serveur/revocations/stockage';
import { ligneAncre, lireAncres, type Ancre } from '@/lib/serveur/revocations/ancres';
import { avertissementDe, lireCadence } from '@/lib/serveur/revocations/avertissement';
import { deriverCles } from '@/lib/serveur/revocations/journal';
import { evaluerCopie } from '@/lib/serveur/revocations/preuve';
import { copierTemoin, creerTemoinDossier } from '@/lib/serveur/revocations/temoin';
import {
  ErreurGestionCles,
  encoderCle,
  executerRotationEssai,
  exigerDoubleControle,
  exigerHorsDepot,
  genererCle,
  detruireDossierEssai,
} from '@/lib/serveur/revocations/cles-gestion';
import { noterAcces } from '@/lib/serveur/revocations/journal-acces';
import { purgerJournalEssai } from '@/lib/serveur/revocations/purge';
import type { CopieRestaurable } from '@/lib/serveur/revocations/purge';

/** Une option qui ne sert pas à la commande est refusée : ignorée, elle ferait croire qu'elle a été vérifiée. */
const OPTIONS: Readonly<Record<string, readonly string[]>> = {
  etat: ['alerter', 'toutes-les'],
  copier: ['vers'],
  verifier: ['de', 'ancre', 'journal'],
  resoudre: [],
  reparer: [],
  'apres-arret': ['depuis'],
  'generer-cle': ['journal-acces'],
  'rotation-essai': ['gardien-a', 'gardien-b', 'journal-acces'],
  purger: [
    'de',
    'ancre',
    'copies',
    'essai',
    'appliquer',
    'gardien-a',
    'gardien-b',
    'journal-acces',
    'inventaire-atteste',
    'finalite-levee-essai',
  ],
};
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/;

const refuser = (message: string): never => {
  throw new ErreurConfigurationRevocations(message);
};

function lireArguments() {
  const texte = { type: 'string' } as const;
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      ...{ vers: texte, de: texte, ancre: texte, journal: texte, depuis: texte },
      ...{ 'gardien-a': texte, 'gardien-b': texte, copies: texte, 'journal-acces': texte },
      ...{
        alerter: { type: 'boolean' },
        'toutes-les': texte,
        essai: { type: 'boolean' },
        appliquer: { type: 'boolean' },
        'inventaire-atteste': { type: 'boolean' },
        'finalite-levee-essai': { type: 'boolean' },
      },
    },
  });
  const [commande = '', ...reste] = positionals;
  const permises = OPTIONS[commande];
  if (!permises) {
    return refuser(
      'Commande attendue : etat, copier, verifier, resoudre, reparer, apres-arret, generer-cle, rotation-essai ou purger.',
    );
  }
  if (reste.length > 0 || Object.keys(values).some((nom) => !permises.includes(nom))) {
    return refuser('Une option ne va pas avec cette commande.');
  }
  if (values['toutes-les'] !== undefined && !values.alerter) return refuser('--toutes-les va avec --alerter.');
  return { commande, ...values, cadence: lireCadence(values['toutes-les']) };
}

async function copier(configuration: ConfigurationRevocations, vers: string): Promise<void> {
  const cles = deriverCles(configuration.cle, configuration.precedentes);
  const bilan = await copierTemoin(configuration.dossier, path.resolve(vers), cles);
  const { copies, desaccords, illisibles, disparues } = bilan;
  console.log(
    `Copie : ${copies} entrée(s) ajoutée(s), ${desaccords.length} en désaccord, ` +
      `${illisibles.length} illisible(s) à la source, ${disparues.length} disparue(s) de la source.`,
  );
  if (desaccords.length + illisibles.length + disparues.length > 0) process.exitCode = 1;
}

/** Les ancres viennent d'ailleurs que de la copie : ligne notée au registre, ou journal du serveur. */
async function ancresDonnees(ligne: string | undefined, journal: string | undefined, reglee: Ancre | null) {
  if (ligne === undefined && journal === undefined) return reglee ? [reglee] : [];
  const texte =
    ligne ??
    (await readFile(path.resolve(journal!), 'utf8').catch(() => refuser('Le fichier de --journal ne se lit pas.')));
  const { ancres, illisibles } = lireAncres(texte);
  if (illisibles > 0) refuser(`${illisibles} ligne(s) d’ancre illisible(s) : il faut des lignes entières.`);
  if (ancres.length === 0) refuser('Aucune ligne « runax:revocations-ancre … » n’a été donnée.');
  return ancres;
}

async function verifier(de: string, ligne: string | undefined, journal: string | undefined): Promise<void> {
  if (ligne !== undefined && journal !== undefined) refuser('Choisissez --ancre ou --journal.');
  // Le dossier vérifié remplace celui des réglages : la personne qui vérifie n'a que la copie et la clé.
  if (!process.env.RUNAX_REVOCATIONS_CLE?.trim()) refuser('RUNAX_REVOCATIONS_CLE est absente.');
  const configuration = lireConfigurationRevocations({ ...process.env, RUNAX_REVOCATIONS_DOSSIER: path.resolve(de) })!;
  const cles = deriverCles(configuration.cle, configuration.precedentes);
  const ancres = await ancresDonnees(ligne, journal, configuration.ancre);
  await readdir(configuration.dossier).catch(() => refuser('Le dossier de --de ne se lit pas.'));
  const lecture = await creerTemoinDossier(configuration.dossier, cles)
    .toutLire()
    .catch(() => refuser('Cette clé n’ouvre pas cette copie : clé d’un autre journal, ou confirmation abîmée.'));
  const verdict = evaluerCopie(lecture, ancres, cles, new Date(), configuration.ageMaxAncreMs);
  const { motifs, prouveJusquA, fraicheur, apresLAncre } = verdict;
  for (const motif of motifs.slice(0, 20)) console.log(`  motif : ${motif}`);
  if (motifs.length > 20) console.log(`  et ${motifs.length - 20} autre(s) motif(s)`);
  console.log(motifs.length === 0 ? 'Copie lisible, suite entière.' : 'Copie inutilisable comme preuve.');
  if (fraicheur !== null && fraicheur !== 'fraiche') process.exitCode = 1;
  if (motifs.length > 0) {
    process.exitCode = 1;
    return;
  }
  const fin = lecture.entrees.at(-1)!;
  console.log(`  ${lecture.entrees.length} entrée(s), la dernière du ${fin.le}. Ce qui a suivi n’est pas ici.`);
  if (prouveJusquA === null) {
    console.log('  Retraits prouvés jusqu’à : rien. Sans --ancre ni --journal, une fin effacée ne se verrait pas.');
    console.log(`  À comparer avec l’ancre gardée ailleurs : ${ligneAncre(fin)}`);
    process.exitCode = 1;
    return;
  }
  console.log(`  Retraits prouvés jusqu’à ${prouveJusquA} : ${ancres.length} ancre(s) retrouvée(s) dans la copie.`);
  if (apresLAncre > 0) console.log(`  ${apresLAncre} entrée(s) ensuite : connues, mais il peut en manquer.`);
  if (fraicheur === 'perimee') console.log(`Ancre périmée : les retraits faits après ${prouveJusquA} sont inconnus.`);
  if (fraicheur === 'douteuse')
    console.log('Heure douteuse : une entrée est datée du futur. Vérifiez l’horloge du poste.');
}

function lireInstant(texte: string | undefined): Date {
  if (!texte || !INSTANT.test(texte) || Number.isNaN(Date.parse(texte))) {
    refuser('Indiquez --depuis <instant UTC>, comme 2026-12-28T10:00:00Z.');
  }
  return new Date(texte!);
}

/** Un avertissement qui n'est pas parti ne passe jamais pour envoyé : le code de sortie le dit au planificateur. */
async function alerter(examen: Examen, cadence: number | undefined): Promise<void> {
  const message = avertissementDe(examen, new Date(), cadence);
  if (message === null) return;
  const manque = (raison: string) => {
    console.error(`Avertissement non envoyé : ${raison}`);
    process.exitCode = 1;
  };
  const a = process.env.RUNAX_SAUVEGARDE_ALERTE_COURRIEL?.trim();
  if (!a) return manque('RUNAX_SAUVEGARDE_ALERTE_COURRIEL est absente.');
  try {
    const envoi = creerEnvoiCourriel(lireConfigurationCourriel());
    if (envoi.mode === 'console') return manque('rien ne part en mode console (RUNAX_COURRIEL_MODE).');
    await envoi.envoyer({ a, ...message });
    console.log('Avertissement envoyé à l’équipe.');
  } catch (erreur) {
    // Ces deux messages ne citent ni adresse, ni réglage, ni réponse du serveur de courriel.
    const connue = erreur instanceof ErreurConfigurationCourriel || erreur instanceof ErreurEnvoiCourriel;
    manque(connue ? erreur.message : 'erreur inattendue.');
  }
}

/** etat, resoudre, reparer et apres-arret : la base, son témoin, et l'ancre des réglages. */
async function surLaBase(
  commande: string,
  arret: Date | null,
  { avertir, cadence }: { avertir: boolean; cadence: number | undefined },
): Promise<void> {
  const stockage = stockageDeInstance();
  if (!estJournalise(stockage)) return refuser('Journal non configuré.');
  try {
    if (commande === 'resoudre') {
      const repris = await stockage.resoudre();
      console.log(repris ? 'Un retrait interrompu a été repris et appliqué.' : 'Aucun retrait interrompu à reprendre.');
    }
    if (commande === 'reparer') console.log(`Témoin : ${await stockage.reparer()} entrée(s) réécrite(s).`);
    // À côté d'un serveur en marche, un retrait en train de s'écrire n'est pas un défaut.
    const examen = arret
      ? { refus: await stockage.daterApresArret(arret), prouveJusquA: null, demarrageJusquA: null }
      : await stockage.examiner({ enCoursAccepte: avertir });
    const { refus, prouveJusquA, demarrageJusquA } = examen;
    if (refus !== null) {
      console.log(`Refus : ${refus}`);
      process.exitCode = 1;
    } else if (arret) {
      console.log('Journal daté. Mettez la ligne ci-dessus, entière, dans RUNAX_REVOCATIONS_ANCRE et au registre.');
    } else {
      console.log('La base et son témoin concordent.');
      console.log(
        prouveJusquA === null
          ? '  Aucune ancre dans les réglages : rien ne prouve encore que ce journal est entier.'
          : `  Retraits prouvés jusqu’à ${prouveJusquA}, heure de l’ancre. Après, il peut en manquer.`,
      );
      if (demarrageJusquA) console.log(`  Démarrage accepté jusqu’à ${demarrageJusquA} avec cette ancre.`);
    }
    if (avertir) await alerter(examen, cadence);
  } finally {
    await stockage.fermer();
  }
}

async function journaliserSiDemande(
  fichier: string | undefined,
  action: 'generer-cle' | 'rotation-essai',
  resultat: 'accepte' | 'refuse',
  gardiens: readonly string[],
  motif: string,
) {
  if (!fichier) return;
  exigerHorsDepot(fichier);
  await noterAcces(fichier, { le: new Date().toISOString(), action, resultat, gardiens, motif });
}

async function genererCleCommande(journalAcces: string | undefined): Promise<void> {
  const cle = encoderCle(genererCle());
  console.log(cle);
  console.error('Clé d’essai tirée. Ne pas la verser au dépôt. Gardiens : à désigner.');
  await journaliserSiDemande(journalAcces, 'generer-cle', 'accepte', [], 'clé tirée, non écrite');
}

async function rotationEssaiCommande(
  gardienA: string | undefined,
  gardienB: string | undefined,
  journalAcces: string | undefined,
): Promise<void> {
  const gardiens = exigerDoubleControle(gardienA, gardienB);
  const bilan = await executerRotationEssai();
  try {
    const ok =
      bilan.lisibleAncienne && bilan.nouvellesSigneesParNouvelle && bilan.ancienneNEcritPlus && bilan.suiteEntiere;
    console.log(ok ? 'Rotation d’essai réussie.' : 'Rotation d’essai incomplète.');
    console.log(`  anciennes entrées lisibles : ${bilan.lisibleAncienne ? 'oui' : 'non'}`);
    console.log(`  nouvelles signées par la nouvelle clé : ${bilan.nouvellesSigneesParNouvelle ? 'oui' : 'non'}`);
    console.log(`  ancienne clé n’écrit plus : ${bilan.ancienneNEcritPlus ? 'oui' : 'non'}`);
    if (!ok) process.exitCode = 1;
    await journaliserSiDemande(
      journalAcces,
      'rotation-essai',
      ok ? 'accepte' : 'refuse',
      gardiens,
      ok ? 'rotation simulée' : 'rotation incomplète',
    );
  } finally {
    await detruireDossierEssai(bilan.dossier);
  }
}

async function purgerCommande(args: {
  de: string | undefined;
  ancre: string | undefined;
  copies: string | undefined;
  essai: boolean;
  appliquer: boolean;
  gardienA: string | undefined;
  gardienB: string | undefined;
  journalAcces: string | undefined;
  inventaireAtteste: boolean;
  finaliteLeveeEssai: boolean;
}): Promise<void> {
  if (!process.env.RUNAX_REVOCATIONS_CLE?.trim()) refuser('RUNAX_REVOCATIONS_CLE est absente.');
  const dossier = path.resolve(args.de || refuser('Indiquez --de <dossier>.'));
  const configuration = lireConfigurationRevocations({ ...process.env, RUNAX_REVOCATIONS_DOSSIER: dossier })!;
  const copies: CopieRestaurable[] = args.copies
    ? (JSON.parse(await readFile(path.resolve(args.copies), 'utf8')) as CopieRestaurable[])
    : [];
  const ancres = args.ancre ? await ancresDonnees(args.ancre, undefined, null) : [];
  const bilan = await purgerJournalEssai({
    dossier,
    cles: deriverCles(configuration.cle, configuration.precedentes),
    copies,
    ancre: ancres[0] ?? configuration.ancre,
    maintenant: new Date(),
    gardienA: args.gardienA ?? '',
    gardienB: args.gardienB ?? '',
    essai: args.essai,
    appliquer: args.appliquer,
    inventaireAtteste: args.inventaireAtteste,
    sauvegardesInterrompues: false,
    finaliteJuridiqueLevee: args.finaliteLeveeEssai,
    gel: null,
    journalAcces: args.journalAcces,
  });
  console.log(`Échéance envisageable jusqu’au numéro ${bilan.jusqua}.`);
  for (const motif of bilan.motifs) console.log(`  motif : ${motif}`);
  console.log(bilan.appliquee ? `Purge d’essai : ${bilan.retirees} entrée(s) retirée(s).` : 'Rien n’a été effacé.');
  console.log(bilan.mention);
}

let avis: { avertir: boolean; cadence: number | undefined } = { avertir: false, cadence: undefined };
try {
  const {
    commande,
    vers,
    de,
    ancre,
    journal,
    depuis,
    alerter: avertir = false,
    cadence,
    'gardien-a': gardienA,
    'gardien-b': gardienB,
    'journal-acces': journalAcces,
    copies,
    essai = false,
    appliquer = false,
    'inventaire-atteste': inventaireAtteste = false,
    'finalite-levee-essai': finaliteLeveeEssai = false,
  } = lireArguments();
  avis = { avertir, cadence };
  if (commande === 'generer-cle') await genererCleCommande(journalAcces);
  else if (commande === 'rotation-essai') await rotationEssaiCommande(gardienA, gardienB, journalAcces);
  else if (commande === 'purger') {
    await purgerCommande({
      de,
      ancre,
      copies,
      essai,
      appliquer,
      gardienA,
      gardienB,
      journalAcces,
      inventaireAtteste,
      finaliteLeveeEssai,
    });
  } else if (commande === 'verifier') {
    await verifier(de || refuser('Indiquez --de <dossier>.'), ancre, journal);
  } else {
    const configuration =
      lireConfigurationRevocations() ?? refuser('RUNAX_REVOCATIONS_CLE et RUNAX_REVOCATIONS_DOSSIER sont absentes.');
    if (commande === 'copier') await copier(configuration, vers || refuser('Indiquez --vers <dossier>.'));
    else await surLaBase(commande, commande === 'apres-arret' ? lireInstant(depuis) : null, avis);
  }
} catch (erreur) {
  // Le message d'une erreur quelconque peut citer une valeur : seul son nom est affiché, sauf refus de configuration
  // ou de gestion des clés, écrits pour être lus.
  const texte =
    erreur instanceof ErreurConfigurationRevocations || erreur instanceof ErreurGestionCles
      ? erreur.message
      : erreur instanceof Error
        ? erreur.name
        : '';
  console.error(`Refus : ${texte}`);
  process.exitCode = 1;
  // Une ligne d'ancre coupée, une base muette : le prochain démarrage échouera aussi.
  if (avis.avertir) await alerter({ refus: texte, prouveJusquA: null, demarrageJusquA: null }, avis.cadence);
}
