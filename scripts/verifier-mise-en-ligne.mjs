#!/usr/bin/env node
/**
 * Preuve de mise en ligne : lit une adresse servie, en lecture seule (GET et HEAD), et dit pour chaque point « réussi »,
 * « échoué » ou « non vérifiable », avec ce qui a été lu. C'est ce relevé, et lui seul, qui permet d'écrire que runax.ca
 * est en ligne (docs/operations/infrastructure-runax-ca.md).
 *
 *   node scripts/verifier-mise-en-ligne.mjs https://runax.ca --commit <sha>
 *
 *   --commit <sha>              commit attendu, 40 caractères : la construction l'a reçu par RUNAX_COMMIT
 *   --construction <id>         ou l'identifiant de construction attendu (.next/BUILD_ID)
 *   --vers <ip[:https[:http]]>  vise ce serveur avant le changement de DNS, comme « curl --resolve »
 *   --langues fr,en             langues attendues (défaut : fr,en)
 *   --indexation fermee|ouverte état attendu des moteurs de recherche (défaut : fermee)
 *   --json <fichier>            écrit aussi le relevé complet
 *
 * Sortie : 0 si tous les points sont réussis, 1 au premier échec, 2 si rien n'échoue mais que la preuve est incomplète.
 *
 * Ce que la plateforme doit servir (pages, langues, en-têtes, marque) est lu dans son code, pas recopié ici. Si la racine
 * n'est pas la plateforme (boutique, ancien aperçu, page de protection), la lecture s'arrête : le reste n'aurait pas de
 * sens, et un site qui n'est pas le nôtre n'est pas parcouru.
 */
import { writeFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import tls from 'node:tls';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const DELAI_MS = 15_000;
const TAILLE_MAX = 5 * 1024 * 1024;
const LOT = 4;

/** Points du relevé, dans l'ordre d'affichage. Chacun y figure toujours, même quand la lecture s'arrête avant lui. */
export const POINTS = {
  racine: 'La racine sert la plateforme, sans page intermédiaire',
  version: 'La version servie est celle attendue',
  certificat: 'Certificat valide pour le domaine et pour www',
  http: 'HTTP renvoie vers HTTPS',
  www: 'www renvoie vers la racine, en une fois, chemin gardé',
  boutique: 'Aucune trace de boutique',
  railway: 'Aucune adresse railway.app',
  entetes: 'En-têtes de sécurité',
  temoins: 'Aucun témoin posé à un visiteur',
  francais: 'Pages publiques en français',
  anglais: 'Pages publiques en anglais',
  adresses: 'Adresses canoniques et versions liées sur le domaine',
  anciennes: 'Anciens liens de la boutique : leur page en une redirection, ou 404 ici',
  mixte: 'Aucun contenu demandé en HTTP',
  fichiers: 'Scripts, styles et polices servis',
  membre: 'Espace membre et administration fermés au visiteur',
  absente: 'Une page absente répond 404, dans la plateforme',
  robots: 'robots.txt et état de l’indexation',
  plan: 'Plan du site',
  manifeste: 'Manifeste et icônes',
  sante: 'Santé du serveur',
};

const PROTECTION = /verifying your connection|just a moment\.\.\.|challenge-platform|cf-chl-|checking your browser/i;
const ADRESSE_RAILWAY = /[\w.-]*\brailway\.app\b/i;
const TRACES_BOUTIQUE = [
  [/cdn\.shopify\.com|\/cdn\/shop\//i, 'fichiers de cdn.shopify.com'],
  [/[\w-]+\.myshopify\.com/i, 'adresse myshopify.com'],
  [/\bShopify\.(?:theme|shop|routes|cdnHost)\b|\bshopify-section\b|\bshopify-features\b/i, 'thème de boutique'],
  [
    /(?:href|action)\s*=\s*["'](?:https?:\/\/[^"'/]+)?(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/(?:cart|panier|checkouts?|collections|products)(?:[/?#][^"']*)?["']/i,
    'lien de panier ou de catalogue',
  ],
];
const ENTETES_BOUTIQUE = /^(?:x-shopify|x-shopid|x-shardid|x-sorting-hat|x-storefront)/i;

// ---------------------------------------------------------------------------------------------------------------- réseau

/**
 * Une requête GET ou HEAD, sans suivre de redirection. La prise est ouverte ici pour choisir où elle va : le serveur donné
 * par --vers, le mandataire du poste (HTTPS_PROXY), ou l'adresse publique.
 */
async function demander(reseau, adresse, methode = 'GET') {
  if (methode !== 'GET' && methode !== 'HEAD') throw new Error('Lecture seule : GET ou HEAD.');
  const url = new URL(adresse);
  const prise = url.protocol === 'https:' ? await ouvrirTls(reseau, url.hostname) : await ouvrirPrise(reseau, url);
  return new Promise((resoudre, rejeter) => {
    const requete = http.request({
      createConnection: () => prise,
      method: methode,
      path: url.pathname + url.search,
      headers: {
        host: url.host,
        'user-agent': 'verifier-mise-en-ligne/1',
        accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        'accept-encoding': 'identity',
        connection: 'close',
      },
    });
    const echouer = (erreur) => {
      prise.destroy();
      rejeter(erreur);
    };
    requete.setTimeout(DELAI_MS, () => echouer(new Error(`aucune réponse en ${DELAI_MS / 1000} s`)));
    requete.on('error', echouer);
    requete.on('response', (reponse) => {
      const morceaux = [];
      let taille = 0;
      reponse.on('data', (morceau) => {
        taille += morceau.length;
        if (taille > TAILLE_MAX) echouer(new Error('réponse de plus de 5 Mio'));
        else morceaux.push(morceau);
      });
      reponse.on('error', echouer);
      reponse.on('end', () => {
        prise.destroy();
        const corps = Buffer.concat(morceaux);
        resoudre({
          url: url.href,
          chemin: url.pathname + url.search,
          statut: reponse.statusCode,
          entetes: reponse.headers,
          corps,
          texte: corps.toString('utf8'),
        });
      });
    });
    requete.end();
  });
}

function attendrePrise(prise, evenement) {
  return new Promise((resoudre, rejeter) => {
    const minuterie = setTimeout(() => {
      prise.destroy();
      rejeter(new Error(`connexion sans réponse en ${DELAI_MS / 1000} s`));
    }, DELAI_MS);
    prise.once(evenement, () => {
      clearTimeout(minuterie);
      resoudre(prise);
    });
    prise.once('error', (erreur) => {
      clearTimeout(minuterie);
      rejeter(erreur);
    });
  });
}

async function ouvrirPrise({ vers, mandataire }, { hostname, protocol, port }) {
  const securise = protocol === 'https:';
  const demande = Number(port) || (securise ? 443 : 80);
  if (vers) {
    const cible = securise ? vers.https : vers.http;
    if (!cible) throw new Error('--vers ne donne pas de port HTTP');
    return attendrePrise(net.connect(cible, vers.ip), 'connect');
  }
  if (!mandataire) return attendrePrise(net.connect(demande, hostname), 'connect');
  const { hostname: hote, port: porte, username, password } = new URL(mandataire);
  const acces = Buffer.from(`${decodeURIComponent(username)}:${decodeURIComponent(password)}`).toString('base64');
  return new Promise((resoudre, rejeter) => {
    const requete = http.request({
      host: hote,
      port: porte || 80,
      method: 'CONNECT',
      path: `${hostname}:${demande}`,
      headers: { host: `${hostname}:${demande}`, ...(username ? { 'proxy-authorization': `Basic ${acces}` } : {}) },
      timeout: DELAI_MS,
    });
    requete.on('connect', ({ statusCode }, prise) => {
      if (statusCode === 200) return resoudre(prise);
      prise.destroy();
      rejeter(new Error(`le mandataire réseau de ce poste refuse la connexion (${statusCode})`));
    });
    requete.on('timeout', () => requete.destroy(new Error('le mandataire réseau de ce poste ne répond pas')));
    requete.on('error', rejeter);
    requete.end();
  });
}

async function ouvrirTls(reseau, hostname, options = { ca: reseau.autorites }) {
  const socket = await ouvrirPrise(reseau, { hostname, protocol: 'https:', port: '' });
  return attendrePrise(tls.connect({ socket, servername: hostname, ...options }), 'secureConnect');
}

/**
 * Certificat présenté pour ce nom. « public » : reconnu par les autorités publiques livrées avec Node ; « poste » : reconnu
 * seulement grâce à une autorité ajoutée sur ce poste, donc présenté par un intermédiaire et non par le site.
 */
async function lireCertificat(reseau, hostname) {
  const lire = async (ca) => {
    const prise = await ouvrirTls(reseau, hostname, { ca, rejectUnauthorized: false });
    const lu = { reconnu: prise.authorized, erreur: prise.authorizationError, certificat: prise.getPeerCertificate() };
    prise.destroy();
    return lu;
  };
  const public_ = await lire(reseau.autoritesPubliques);
  if (public_.reconnu) return { ...public_, par: 'public' };
  const poste = await lire(reseau.autoritesDuPoste);
  return poste.reconnu ? { ...poste, par: 'poste' } : { ...public_, par: null };
}

// --------------------------------------------------------------------------------------------------------- lecture des pages

const decoder = (texte) =>
  texte
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/** Attributs de chaque balise de ce nom. */
function balises(html, nom) {
  return [...html.matchAll(new RegExp(`<${nom}\\b((?:[^>"']|"[^"]*"|'[^']*')*)>`, 'gi'))].map(([, attributs]) =>
    Object.fromEntries(
      [...attributs.matchAll(/([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map(
        ([, cle, a, b, c]) => [cle.toLowerCase(), decoder(a ?? b ?? c ?? '')],
      ),
    ),
  );
}

const titreDe = (html) => decoder(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? '').trim();
const metaDe = (html, nom) => balises(html, 'meta').find((m) => m.name === nom || m.property === nom)?.content;
const langueDe = (html) => balises(html, 'html')[0]?.lang;
const liensDe = (html, rel) => balises(html, 'link').filter((l) => (l.rel ?? '').split(/\s+/).includes(rel));

/** Identifiant de construction, que Next.js écrit dans les données de chaque page. */
const constructionDe = (html) => /\\?"b\\?":\\?"([\w-]{8,})\\?"/.exec(html)?.[1];

function tracesDeBoutique({ entetes, texte }) {
  const traces = TRACES_BOUTIQUE.filter(([motif]) => motif.test(texte)).map(([, nom]) => nom);
  if (/shopify/i.test(`${entetes['powered-by'] ?? ''} ${entetes['x-powered-by'] ?? ''}`))
    traces.push('en-tête powered-by: Shopify');
  const autres = Object.keys(entetes).filter((nom) => ENTETES_BOUTIQUE.test(nom));
  if (autres.length > 0) traces.push(`en-têtes ${autres.join(', ')}`);
  if (/_shopify|cart_currency/i.test(String(entetes['set-cookie'] ?? ''))) traces.push('témoins de boutique');
  return traces;
}

const adresseRailway = ({ entetes, texte }) =>
  (ADRESSE_RAILWAY.exec(texte) ?? ADRESSE_RAILWAY.exec(JSON.stringify(entetes)))?.[0];

/** Fichiers demandés en HTTP par la page, et liens en HTTP vers le site lui-même. Un lien vers un autre site n'en est pas. */
function contenusMixtes(html, domaine) {
  const trouves = [];
  for (const nom of ['script', 'img', 'iframe', 'source', 'video', 'audio', 'link', 'form', 'embed', 'object', 'a']) {
    for (const balise of balises(html, nom)) {
      // Une adresse canonique ou une autre version se cite, elle ne se charge pas : le point « adresses » la lit.
      if (nom === 'link' && /canonical|alternate/.test(balise.rel ?? '')) continue;
      for (const cle of ['src', 'srcset', 'action', 'poster', 'data', 'href']) {
        const valeur = balise[cle];
        if (!valeur || !/(?:^|[\s,])http:\/\//i.test(valeur)) continue;
        if (
          nom === 'a' &&
          !new RegExp(`^http://(?:www\\.)?${domaine.replaceAll('.', '\\.')}(?:[:/?#]|$)`, 'i').test(valeur)
        )
          continue;
        trouves.push(`<${nom} ${cle}="${valeur.slice(0, 80)}">`);
      }
    }
  }
  return trouves;
}

async function parLots(liste, faire) {
  const resultats = [];
  for (let debut = 0; debut < liste.length; debut += LOT) {
    resultats.push(...(await Promise.all(liste.slice(debut, debut + LOT).map(faire))));
  }
  return resultats;
}

const jour = (date) => new Date(date).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

// ------------------------------------------------------------------------------------------------------------------ relevé

/** Ce que la plateforme doit servir, lu dans son code. */
async function lireAttentes() {
  await import('./chargeur-ts.mjs');
  const lire = (chemin) => import(new URL(`../${chemin}`, import.meta.url).href);
  const [navigation, pages, marque, seo, boutique, configuration] = await Promise.all(
    [
      'lib/navigation.ts',
      'lib/i18n/pages.ts',
      'lib/ecosysteme/marque.ts',
      'lib/seo.ts',
      'lib/domain/adresses-boutique.ts',
      'next.config.ts',
    ].map(lire),
  );
  // Hors indexation ne veut pas dire fermé : ces deux pages s'ouvrent sans compte ; les autres demandent d'être connecté.
  const reservee = (page) => seo.estHorsIndex(page) && page !== '/contact' && page !== '/outils/import';
  const publique = (page) => !page.includes('[') && !reservee(page);
  const regles = await configuration.default.headers();
  return {
    marque: marque.MARQUE,
    francais: navigation.sitePages.map(({ href }) => href).filter(publique),
    anglais: pages.pagesTraduites('en').filter(publique),
    horsIndex: seo.estHorsIndex,
    anciennes: boutique.ADRESSES_BOUTIQUE,
    entetes: regles.find(({ source }) => source === '/:path*').headers,
  };
}

/**
 * Relevé complet. `autoritesPubliques` et `autoritesDuPoste` servent aux essais, qui présentent leurs propres certificats.
 * Renvoie un point par ligne de POINTS, dans le même ordre.
 */
export async function verifierMiseEnLigne({
  adresse,
  commit,
  construction,
  vers,
  langues = ['fr', 'en'],
  indexation = 'fermee',
  autoritesPubliques = tls.rootCertificates,
  autoritesDuPoste,
  mandataire = process.env.HTTPS_PROXY || process.env.https_proxy,
}) {
  const releve = {};
  const noter = (id, etat, preuve) => (releve[id] = { id, titre: POINTS[id], etat, preuve });
  /** Réussi sans défaut ; sinon échoué, avec les premiers défauts. */
  const juger = (id, defauts, preuve) => {
    if (defauts.length === 0) return noter(id, 'réussi', preuve);
    const reste = defauts.length > 4 ? ` ; et ${defauts.length - 4} autres` : '';
    return noter(id, 'échoué', defauts.slice(0, 4).join(' ; ') + reste);
  };
  const finir = (raison) => {
    for (const id of Object.keys(POINTS)) if (!releve[id]) noter(id, 'non vérifiable', raison);
    return Object.keys(POINTS).map((id) => releve[id]);
  };

  const site = new URL(adresse);
  const domaine = site.hostname;
  if (site.protocol !== 'https:' || site.pathname !== '/' || site.search || site.port) {
    noter(
      'racine',
      'échoué',
      `${adresse} n’est pas une adresse publique : attendu https://<domaine>, sans chemin ni port`,
    );
    return finir('adresse refusée');
  }
  const origine = `https://${domaine}`;
  const reseau = { vers, mandataire: vers ? undefined : mandataire, autoritesPubliques, autoritesDuPoste };
  const attendu = await lireAttentes();
  const lire = (chemin, methode) => demander(reseau, origine + chemin, methode);

  // 1. Certificat : sans lui, personne ne voit la page, et rien de ce qui suit ne prouverait quoi que ce soit.
  let lu;
  try {
    lu = await lireCertificat(reseau, domaine);
  } catch (erreur) {
    noter('racine', 'échoué', `aucune réponse en HTTPS : ${erreur.code ?? ''} ${erreur.message}`.replace('  ', ' '));
    return finir('le site ne répond pas en HTTPS depuis ce poste');
  }
  const { certificat } = lu;
  const fin = certificat.valid_to ? jour(certificat.valid_to) : 'inconnue';
  const emetteur = [certificat.issuer?.O, certificat.issuer?.CN].filter(Boolean).join(', ');
  if (lu.par === null) {
    noter(
      'certificat',
      'échoué',
      `refusé par un navigateur (${lu.erreur}) : émis par ${emetteur}, valable jusqu’au ${fin}`,
    );
    noter('racine', 'échoué', 'un navigateur bloque la page : le certificat n’est pas valide');
    return finir('certificat refusé : ce que répond ce serveur ne prouve rien');
  }
  reseau.autorites = lu.par === 'public' ? autoritesPubliques : autoritesDuPoste;
  if (lu.par === 'poste') {
    noter(
      'certificat',
      'non vérifiable',
      `ce poste passe par un intermédiaire, qui présente son propre certificat (${emetteur}) : à relever d’un poste ordinaire`,
    );
  } else {
    const www = await lireCertificat(reseau, `www.${domaine}`).catch((erreur) => ({
      par: null,
      erreur: erreur.message,
    }));
    juger(
      'certificat',
      www.par === 'public' ? [] : [`www.${domaine} : ${www.erreur}`],
      `${domaine} et www : émis par ${emetteur}, valable du ${jour(certificat.valid_from)} au ${fin}`,
    );
  }

  // 2. Racine : la plateforme elle-même, ou rien.
  let racine;
  try {
    racine = await lire('/');
  } catch (erreur) {
    noter('racine', 'échoué', `aucune réponse : ${erreur.message}`);
    return finir('la racine ne répond pas');
  }
  const boutique = tracesDeBoutique(racine);
  const railway = adresseRailway(racine);
  if (PROTECTION.test(racine.texte) || racine.entetes['cf-mitigated'] === 'challenge') {
    noter(
      'racine',
      'échoué',
      `${racine.statut} : une page de protection (« ${titreDe(racine.texte) || 'Verifying your connection…'} ») répond à la place du site. Il n’est pas vérifiable depuis ce poste, et ce n’est pas une réussite`,
    );
    if (boutique.length > 0) noter('boutique', 'échoué', boutique.join(', '));
    return finir('une page de protection cache le site');
  }
  const signes = {
    'le nom de l’application': metaDe(racine.texte, 'application-name') === attendu.marque,
    'le contenu principal': balises(racine.texte, 'main').some(({ id }) => id === 'contenu'),
    'les données de page de Next.js': racine.texte.includes('self.__next_f'),
    'la langue fr-CA': langueDe(racine.texte) === 'fr-CA',
  };
  const manquants = Object.keys(signes).filter((nom) => !signes[nom]);
  if (racine.statut !== 200 || manquants.length > 0) {
    const vers_ = racine.entetes.location ? ` vers ${racine.entetes.location}` : '';
    const generateur = metaDe(racine.texte, 'generator');
    noter(
      'racine',
      'échoué',
      `ce n’est pas la plateforme : ${racine.statut}${vers_}, titre « ${titreDe(racine.texte) || 'aucun'} »${generateur ? `, site produit par ${generateur}` : ''} ; manque ${manquants.join(', ') || 'une réponse 200'}`,
    );
    if (boutique.length > 0) noter('boutique', 'échoué', boutique.join(', '));
    if (railway) noter('railway', 'échoué', railway);
    return finir('la racine n’est pas la plateforme');
  }
  noter('racine', 'réussi', `200 sans redirection, titre « ${titreDe(racine.texte)} »`);

  // 3. Version.
  const servie = constructionDe(racine.texte);
  const voulue = commit ?? construction;
  if (!voulue)
    noter('version', 'non vérifiable', `servie : ${servie ?? 'illisible'} ; donnez --commit ou --construction`);
  else
    juger(
      'version',
      servie === voulue ? [] : [`servie : ${servie ?? 'illisible'} ; attendue : ${voulue}`],
      `${commit ? 'commit' : 'construction'} ${servie}`,
    );

  // 4. Domaine : HTTP et www, avec un chemin et une requête, qui doivent arriver intacts.
  const trajet = '/outils?essai=1';
  const permanente = ({ statut }) => statut === 301 || statut === 308;
  try {
    const nu = await demander(reseau, `http://${domaine}${trajet}`);
    const deWww = await demander(reseau, `http://www.${domaine}/`);
    juger(
      'http',
      [
        ...(permanente(nu) && nu.entetes.location === origine + trajet
          ? []
          : [`http://${domaine}${trajet} : ${nu.statut} vers ${nu.entetes.location ?? 'rien'}`]),
        ...(permanente(deWww) && /^https:\/\//.test(deWww.entetes.location ?? '')
          ? []
          : [`http://www.${domaine}/ : ${deWww.statut} vers ${deWww.entetes.location ?? 'rien'}`]),
      ],
      `${nu.statut} vers ${nu.entetes.location}`,
    );
  } catch (erreur) {
    if (vers && !vers.http) noter('http', 'non vérifiable', erreur.message);
    else noter('http', 'échoué', `aucune réponse en HTTP : ${erreur.message}`);
  }
  try {
    const reponse = await demander(reseau, `https://www.${domaine}${trajet}`);
    juger(
      'www',
      permanente(reponse) && reponse.entetes.location === origine + trajet
        ? []
        : [`https://www.${domaine}${trajet} : ${reponse.statut} vers ${reponse.entetes.location ?? 'rien'}`],
      `${reponse.statut} vers ${reponse.entetes.location}`,
    );
  } catch (erreur) {
    noter('www', 'échoué', `aucune réponse : ${erreur.message}`);
  }

  // 5. Pages publiques, dans chaque langue.
  const lirePages = (chemins) =>
    parLots(chemins, (chemin) =>
      lire(chemin).catch((erreur) => ({ chemin, statut: 0, entetes: {}, texte: '', erreur: erreur.message })),
    );
  const enAnglais = (page) => (page === '/' ? '/en' : `/en${page}`);
  const pages = {
    fr: await lirePages(attendu.francais),
    en: langues.includes('en') ? await lirePages(attendu.anglais.map(enAnglais)) : [],
  };
  const defautsDePage = (langue) =>
    pages[langue].flatMap(({ chemin, statut, texte, entetes, erreur }) => {
      if (statut !== 200)
        return [`${chemin} : ${erreur ?? `${statut} ${entetes.location ? `vers ${entetes.location}` : ''}`.trim()}`];
      const defauts = [];
      if (langueDe(texte) !== `${langue}-CA`) defauts.push(`langue ${langueDe(texte)}`);
      if (!titreDe(texte).includes(attendu.marque)) defauts.push(`titre « ${titreDe(texte)} »`);
      if (balises(texte, 'h1').length !== 1) defauts.push(`${balises(texte, 'h1').length} titres principaux`);
      return defauts.length > 0 ? [`${chemin} : ${defauts.join(', ')}`] : [];
    });
  juger('francais', defautsDePage('fr'), `${pages.fr.length} pages en fr-CA, toutes 200`);
  if (langues.includes('en')) juger('anglais', defautsDePage('en'), `${pages.en.length} pages en en-CA, toutes 200`);
  else {
    const anglaise = await lire('/en');
    juger(
      'anglais',
      anglaise.statut === 404 ? [] : [`/en répond ${anglaise.statut} alors que l’anglais n’est pas publié`],
      'anglais non publié, comme demandé : /en répond 404',
    );
  }

  // 6. Anciens liens de la boutique, sans suivre les redirections, puis les pages où ils mènent.
  const anciennes = await lirePages(Object.keys(attendu.anciennes));
  const arrivees = await lirePages([...new Set(Object.values(attendu.anciennes).filter(Boolean))]);
  const perdues = arrivees.filter(({ statut }) => statut !== 200);
  const malMenees = anciennes.filter((reponse) => {
    const page = attendu.anciennes[reponse.chemin];
    if (page === null) return reponse.statut !== 404;
    return !permanente(reponse) || new URL(reponse.entetes.location ?? '', origine).href !== origine + page;
  });
  juger(
    'anciennes',
    [...malMenees, ...perdues].map(
      ({ chemin, statut, entetes, erreur }) =>
        `${chemin} : ${erreur ?? statut}${entetes.location ? ` vers ${entetes.location}` : ''}, ${attendu.anciennes[chemin] ?? (chemin in attendu.anciennes ? 404 : 200)} attendu`,
    ),
    `${anciennes.length} adresses : ${anciennes.filter(({ statut }) => statut !== 404).length} vers leur page, les autres en 404`,
  );

  const lues = [racine, ...pages.fr, ...pages.en];
  const partout = (trouver) =>
    lues.flatMap((page) =>
      [trouver(page)]
        .flat()
        .filter(Boolean)
        .map((defaut) => `${page.chemin} : ${defaut}`),
    );

  juger(
    'boutique',
    partout(tracesDeBoutique),
    `aucune sur ${lues.length} pages : ni en-tête, ni fichier, ni lien de panier ou de catalogue`,
  );
  juger('railway', partout(adresseRailway), `aucune sur ${lues.length} pages, en-têtes compris`);
  juger(
    'mixte',
    partout(({ texte }) => contenusMixtes(texte, domaine)),
    `aucun sur ${lues.length} pages`,
  );
  juger(
    'temoins',
    partout(({ entetes }) => entetes['set-cookie']?.map((t) => `pose « ${t.split('=')[0]} »`)),
    `aucun sur ${lues.length} pages`,
  );
  juger(
    'adresses',
    partout(({ chemin, texte, statut }) => {
      if (statut !== 200) return [];
      const canoniques = liensDe(texte, 'canonical').map(({ href }) => href);
      // La racine s'écrit avec ou sans barre finale : c'est la même adresse.
      const normale = (href) => (URL.canParse(href) ? new URL(href).href : href);
      const defauts =
        canoniques.length === 1 && normale(canoniques[0]) === normale(origine + chemin)
          ? []
          : [`adresse canonique ${canoniques.join(', ') || 'absente'}`];
      const liees = [
        ...liensDe(texte, 'alternate')
          .filter((l) => l.hreflang)
          .map((l) => l.href),
        metaDe(texte, 'og:url'),
        metaDe(texte, 'og:image'),
      ].filter(Boolean);
      return [
        ...defauts,
        ...liees
          .filter((href) => !href.startsWith(`${origine}/`) && href !== origine)
          .map((href) => `adresse liée ${href}`),
      ];
    }),
    `${lues.length} pages, toutes sur ${origine}`,
  );

  // 7. En-têtes de sécurité : ceux du code, plus la politique de contenu, dont le jeton change à chaque réponse.
  const seconde = await lire('/');
  const sante = await lire('/api/sante');
  const manifeste = await lire('/manifest.webmanifest');
  const politique = racine.entetes['content-security-policy'] ?? '';
  const scripts = /script-src ([^;]*)/.exec(politique)?.[1] ?? '';
  const nonce = (entetes) => /'nonce-([^']+)'/.exec(entetes['content-security-policy'] ?? '')?.[1];
  juger(
    'entetes',
    [
      ...[racine, sante, manifeste].flatMap(({ chemin, entetes }) =>
        attendu.entetes
          .filter(({ key, value }) => entetes[key.toLowerCase()] !== value)
          .map(({ key }) => `${chemin} : ${key} = ${entetes[key.toLowerCase()] ?? 'absent'}`),
      ),
      ...[
        "default-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        'upgrade-insecure-requests',
      ]
        .filter((regle) => !politique.includes(regle))
        .map((regle) => `politique de contenu sans ${regle}`),
      ...(/'unsafe-inline'|'unsafe-eval'/.test(scripts) || !scripts.includes("'strict-dynamic'")
        ? [`script-src ${scripts || 'absent'}`]
        : []),
      ...(nonce(racine.entetes) && nonce(racine.entetes) !== nonce(seconde.entetes)
        ? []
        : ['jeton de la politique de contenu répété : la page est servie depuis un cache']),
      ...['x-powered-by', 'powered-by']
        .filter((nom) => racine.entetes[nom])
        .map((nom) => `${nom} : ${racine.entetes[nom]}`),
    ],
    `${attendu.entetes.length} en-têtes du code sur la racine, la santé et le manifeste ; politique de contenu à jeton unique`,
  );

  // 8. Fichiers de la page d'accueil.
  const TYPES = { script: /javascript/, style: /text\/css/, font: /font|octet-stream/ };
  const fichiers = [
    ...balises(racine.texte, 'script')
      .filter((s) => s.src)
      .map((s) => ['script', s.src]),
    ...liensDe(racine.texte, 'stylesheet').map((l) => ['style', l.href]),
    ...liensDe(racine.texte, 'preload')
      .filter((l) => l.as === 'font')
      .map((l) => ['font', l.href]),
  ];
  juger(
    'fichiers',
    (
      await parLots(fichiers, async ([sorte, href]) => {
        const cible = new URL(href, origine);
        if (cible.origin !== origine) return [`${href} vient d’un autre site`];
        const reponse = await lire(cible.pathname + cible.search, 'HEAD').catch((erreur) => ({
          statut: erreur.message,
          entetes: {},
        }));
        const type = reponse.entetes['content-type'] ?? 'aucun';
        return reponse.statut === 200 && TYPES[sorte].test(type)
          ? []
          : [`${cible.pathname} : ${reponse.statut}, ${type}`];
      })
    )
      .flat()
      .concat(fichiers.length === 0 ? ['aucun script ni style dans la page'] : []),
    `${fichiers.length} fichiers, tous 200 et du bon type`,
  );

  // 9. Ce qui est fermé au visiteur : aucune page ne s'ouvre, aucune réponse n'est gardée ni indexée.
  const fermees = [
    '/mon-espace',
    '/mon-espace/sorties',
    '/mon-espace/plans',
    '/mon-espace/coaching',
    '/mon-espace/confidentialite',
    '/communaute/challenges',
    '/administration',
    '/administration/coachs',
  ];
  const acces = await parLots([...fermees, ...(langues.includes('en') ? ['/en/mon-espace'] : [])], async (chemin) => {
    const { statut, entetes } = await lire(chemin);
    const connexion =
      statut >= 300 &&
      statut < 400 &&
      /^(?:https:\/\/[^/]+)?(?:\/en)?\/compte\/connexion(?:[?#]|$)/.test(entetes.location ?? '');
    const memeSite = connexion && new URL(entetes.location, origine).origin === origine;
    const defauts = [];
    if (!memeSite && statut !== 404) defauts.push(`${statut} ${entetes.location ?? ''}`.trim());
    if (!/no-store/.test(entetes['cache-control'] ?? '')) defauts.push('gardée en cache');
    if (!chemin.startsWith('/communaute/') && !/noindex/.test(entetes['x-robots-tag'] ?? '')) defauts.push('indexable');
    return defauts.length > 0 ? [`${chemin} : ${defauts.join(', ')}`] : [];
  });
  const mois = new Date().toISOString().slice(0, 7);
  const donnees = await lire(`/api/recaps/${mois}`);
  juger(
    'membre',
    [...acces.flat(), ...(donnees.statut === 401 ? [] : [`/api/recaps/${mois} : ${donnees.statut} sans session`])],
    `${acces.length} pages renvoyées vers la connexion ou absentes ; données : 401 sans session`,
  );

  // 10. Page absente, dans chaque langue.
  const hasard = `/page-absente-${randomBytes(6).toString('hex')}`;
  const absentes = await parLots([hasard, ...(langues.includes('en') ? [`/en${hasard}`] : [])], (chemin) =>
    lire(chemin),
  );
  juger(
    'absente',
    absentes.flatMap(({ chemin, statut, texte }) => {
      const defauts = [];
      if (statut !== 404) defauts.push(String(statut));
      // Next.js envoie cette page en données, que le navigateur affiche : elles portent la même construction que la racine.
      if (!servie || constructionDe(texte) !== servie) defauts.push('page étrangère à la plateforme');
      if (/\bat [\w.<>]+ \(|node_modules\//.test(texte)) defauts.push('détail technique affiché');
      return defauts.length > 0 ? [`${chemin} : ${defauts.join(', ')}`] : [];
    }),
    `404 dans la plateforme, ${absentes.length} langue(s)`,
  );

  // 11. Indexation : robots.txt, la balise des pages et le plan du site disent la même chose, et celle qui est attendue.
  const robots = await lire('/robots.txt');
  const plan = await lire('/sitemap.xml');
  const ouverte = indexation === 'ouverte';
  const fermeTout = /^disallow:\s*\/\s*$/im.test(robots.texte);
  const baliseFermee = /noindex/.test(
    `${metaDe(racine.texte, 'robots') ?? ''} ${racine.entetes['x-robots-tag'] ?? ''}`,
  );
  const citePlan = robots.texte.includes(`Sitemap: ${origine}/sitemap.xml`);
  juger(
    'robots',
    [
      ...(robots.statut === 200 && /^text\/plain/.test(robots.entetes['content-type'] ?? '')
        ? []
        : [`/robots.txt : ${robots.statut}, ${robots.entetes['content-type']}`]),
      ...(fermeTout === !ouverte
        ? []
        : [`robots.txt ${fermeTout ? 'ferme' : 'ouvre'} le site, attendu : indexation ${indexation}`]),
      ...(baliseFermee === !ouverte
        ? []
        : [`la page d’accueil est ${baliseFermee ? '« noindex »' : 'indexable'}, attendu : indexation ${indexation}`]),
      ...(citePlan === ouverte ? [] : [`robots.txt ${citePlan ? 'cite' : 'ne cite pas'} ${origine}/sitemap.xml`]),
    ],
    `indexation ${indexation} : robots.txt et la page d’accueil le disent tous les deux`,
  );
  const inscrites = [...plan.texte.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, loc]) => decoder(loc));
  const attendues = attendu.francais
    .filter((page) => !attendu.horsIndex(page))
    .map((page) => new URL(page, origine).href);
  juger(
    'plan',
    [
      ...(plan.statut === 200 && /xml/.test(plan.entetes['content-type'] ?? '')
        ? []
        : [`/sitemap.xml : ${plan.statut}, ${plan.entetes['content-type']}`]),
      ...inscrites
        .filter((loc) => new URL(loc, 'http://sans-domaine').origin !== origine)
        .map((loc) => `adresse d’un autre site : ${loc}`),
      ...(ouverte
        ? attendues
            .filter((page) => !inscrites.some((loc) => URL.canParse(loc) && new URL(loc).href === page))
            .map((page) => `page absente du plan : ${page}`)
        : []),
      ...(!ouverte && inscrites.length > 0
        ? [`${inscrites.length} adresses proposées alors que l’indexation est fermée`]
        : []),
    ],
    ouverte
      ? `${inscrites.length} adresses, toutes sur ${origine}`
      : 'vide, comme attendu tant que l’indexation est fermée',
  );

  // 12. Application installable.
  let contenu;
  try {
    contenu = JSON.parse(manifeste.texte);
  } catch {
    contenu = {};
  }
  const icones = [
    ...(contenu.icons ?? []).map(({ src, sizes }) => ({ src, sizes })),
    ...liensDe(racine.texte, 'icon').map(({ href }) => ({ src: href })),
    ...liensDe(racine.texte, 'apple-touch-icon').map(({ href, sizes }) => ({ src: href, sizes })),
  ];
  const defautsIcones = await parLots(icones, async ({ src, sizes }) => {
    const cible = new URL(src, origine);
    if (cible.origin !== origine) return [`${src} vient d’un autre site`];
    const { statut, entetes, corps } = await lire(cible.pathname + cible.search);
    if (statut !== 200 || !/^image\//.test(entetes['content-type'] ?? ''))
      return [`${cible.pathname} : ${statut}, ${entetes['content-type']}`];
    if (!sizes || sizes === 'any' || !/png/.test(entetes['content-type'])) return [];
    const taille = `${corps.readUInt32BE(16)}x${corps.readUInt32BE(20)}`;
    return taille === sizes ? [] : [`${cible.pathname} mesure ${taille}, annoncé ${sizes}`];
  });
  juger(
    'manifeste',
    [
      ...(manifeste.statut === 200 && contenu.name === attendu.marque && contenu.start_url === '/'
        ? []
        : [`/manifest.webmanifest : ${manifeste.statut}, nom « ${contenu.name ?? 'illisible'} »`]),
      ...((contenu.icons ?? []).length >= 3 ? [] : [`${(contenu.icons ?? []).length} icône(s) dans le manifeste`]),
      ...defautsIcones.flat(),
    ],
    `« ${contenu.name} », ${icones.length} icônes à la bonne taille`,
  );

  // 13. Santé. Le corps porte l’état du stockage et le SHA servi, rien d’autre.
  let corpsSante = null;
  try {
    corpsSante = JSON.parse(sante.texte);
  } catch {
    corpsSante = null;
  }
  const commitSante = corpsSante && typeof corpsSante === 'object' ? corpsSante.commit : undefined;
  const clesSante =
    corpsSante && typeof corpsSante === 'object' && !Array.isArray(corpsSante) ? Object.keys(corpsSante).sort() : [];
  juger(
    'sante',
    [
      ...(sante.statut === 200 && corpsSante?.etat === 'ok'
        ? []
        : [`/api/sante : ${sante.statut} ${sante.texte.slice(0, 80)}`]),
      ...(clesSante.join(',') === 'commit,etat' ? [] : ['/api/sante : champs inattendus']),
      ...(commitSante === null || (typeof commitSante === 'string' && /^[0-9a-f]{40}$/.test(commitSante))
        ? []
        : ['/api/sante : commit absent ou mal formé']),
      ...(commit && commitSante !== commit
        ? [`/api/sante : commit ${commitSante ?? 'absent'}, attendu ${commit}`]
        : []),
    ],
    `/api/sante : 200, le stockage répond, commit ${commitSante ?? 'inconnu'}`,
  );
  return finir('point non joué');
}

/** 0 : tout est réussi ; 1 : au moins un échec ; 2 : aucun échec, preuve incomplète. */
export function codeDeSortie(releve) {
  if (releve.some(({ etat }) => etat === 'échoué')) return 1;
  return releve.every(({ etat }) => etat === 'réussi') ? 0 : 2;
}

export function rendre(releve, adresse, instant) {
  const compte = (etat) => releve.filter((point) => point.etat === etat).length;
  const verdict = ['EN LIGNE : tous les points sont réussis', 'PAS EN LIGNE', 'NON PROUVÉ : ce n’est pas une réussite'][
    codeDeSortie(releve)
  ];
  return [
    `Mise en ligne de ${adresse} · relevé du ${jour(instant)} · lecture seule`,
    ...releve.map(
      ({ etat, titre, preuve }) => `  ${etat.toUpperCase().padEnd(15)} ${titre}\n                  ${preuve}`,
    ),
    `VERDICT : ${verdict} (${compte('réussi')} réussis, ${compte('échoué')} échoués, ${compte('non vérifiable')} non vérifiables)`,
  ].join('\n');
}

/** Options de la ligne de commande. Une option inconnue ou mal écrite arrête tout : elle fausserait la preuve. */
export function lireArguments(arguments_) {
  const [adresse, ...reste] = arguments_;
  const options = { adresse };
  if (!adresse || !URL.canParse(adresse))
    throw new Error('Usage : node scripts/verifier-mise-en-ligne.mjs https://<domaine> --commit <sha>');
  for (let i = 0; i < reste.length; i += 2) {
    const [cle, valeur] = [reste[i], reste[i + 1]];
    if (valeur === undefined) throw new Error(`${cle} attend une valeur.`);
    if (cle === '--commit') {
      if (!/^[0-9a-f]{40}$/.test(valeur))
        throw new Error('--commit attend un SHA complet : 40 caractères, en minuscules.');
      options.commit = valeur;
    } else if (cle === '--construction') options.construction = valeur;
    else if (cle === '--vers') {
      const [ip, https = '443', enClair] = valeur.split(':');
      if (net.isIP(ip) !== 4 || ![https, enClair ?? '80'].every((port) => /^\d{1,5}$/.test(port)))
        throw new Error('--vers attend <IPv4[:port HTTPS[:port HTTP]]>.');
      options.vers = { ip, https: Number(https), http: enClair ? Number(enClair) : https === '443' ? 80 : undefined };
    } else if (cle === '--langues') {
      if (!/^fr(?:,en)?$/.test(valeur)) throw new Error('--langues attend « fr » ou « fr,en ».');
      options.langues = valeur.split(',');
    } else if (cle === '--indexation') {
      if (!/^(?:fermee|ouverte)$/.test(valeur)) throw new Error('--indexation attend « fermee » ou « ouverte ».');
      options.indexation = valeur;
    } else if (cle === '--json') options.json = valeur;
    else throw new Error(`Option inconnue : ${cle}`);
  }
  if (options.commit && options.construction) throw new Error('Donnez --commit ou --construction, pas les deux.');
  return options;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { json, ...options } = lireArguments(process.argv.slice(2));
    const instant = new Date();
    const releve = await verifierMiseEnLigne(options);
    if (json)
      await writeFile(
        json,
        JSON.stringify(
          { adresse: options.adresse, instant, attendu: options.commit ?? options.construction ?? null, releve },
          null,
          2,
        ) + '\n',
      );
    console.log(rendre(releve, options.adresse, instant));
    process.exitCode = codeDeSortie(releve);
  } catch (erreur) {
    console.error(erreur.message);
    process.exitCode = 1;
  }
}
