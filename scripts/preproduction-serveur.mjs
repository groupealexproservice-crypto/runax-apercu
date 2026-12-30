/**
 * Préproduction privée sur un serveur Docker existant (infra/preproduction/compose-serveur-existant.yml) :
 * contrôle de la pile, et réglages à remettre à l'hébergeur. Aucun appel réseau, rien n'est installé ici.
 * Mode d'emploi : docs/preproduction/serveur-existant.md.
 */
import { createHash, randomInt } from 'node:crypto';
import { isIP } from 'node:net';

export const PILE_SERVEUR = 'infra/preproduction/compose-serveur-existant.yml';
/** Longueur acceptée par l'outil Docker de l'hébergeur, lue le 29 décembre 2026. */
export const LIMITE_PILE = 8192;

/** Sans caractères faciles à confondre : 24 tirages valent 118 bits, une empreinte ne se devine pas. */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

const INTERDITS = {
  build: /^\s*build:/m,
  ports: /^\s*(ports|expose):/m,
  privileged: /^\s*privileged:/m,
  network_mode: /^\s*network_mode:/m,
  cap_add: /^\s*cap_add:/m,
  'docker.sock': /docker\.sock/,
  'runax.ca': /runax\.ca/,
};

const DRAPEAUX_FERMES = [
  "NEXT_PUBLIC_INDEXABLE: 'false'",
  "STRIPE_PAYMENTS_ENABLED: 'false'",
  "SHOPIFY_CHECKOUT_ENABLED: 'false'",
  "SHOPIFY_PRODUIT_PUBLIE: 'false'",
  "SHOPIFY_PLAN_MENSUEL_VERIFIE: 'false'",
  "RUNAX_PREPRODUCTION: 'true'",
  'RUNAX_ENVIRONNEMENT: essai',
  'RUNAX_COURRIEL_DOMAINES_AUTORISES: example.test',
];

/** Blocs de premier rang d'une section : nom et texte, d'après l'indentation du fichier. */
function blocs(texte, section) {
  const debut = texte.search(new RegExp(`^${section}:\\s*$`, 'm'));
  if (debut === -1) return [];
  const suite = texte.slice(debut).split('\n').slice(1);
  const fin = suite.findIndex((ligne) => /^\S/.test(ligne) && !ligne.startsWith('#'));
  const trouves = [];
  for (const ligne of fin === -1 ? suite : suite.slice(0, fin)) {
    if (/^\s*#/.test(ligne)) continue;
    const nom = /^ {2}([A-Za-z0-9_.-]+):/.exec(ligne)?.[1];
    if (nom) trouves.push({ nom, texte: `${ligne}\n` });
    else if (trouves.length > 0) trouves.at(-1).texte += `${ligne}\n`;
  }
  return trouves;
}

/** Variables que la pile exige sans valeur par défaut. */
export function variablesExigees(texte) {
  return [...new Set([...texte.matchAll(/\$\{([A-Z_]+):\?/g)].map(([, nom]) => nom))].sort();
}

/** Raisons de refuser la pile. Vide : elle reste privée, bornée et sans effet sur les autres applications. */
export function controlerPile(texte) {
  const erreurs = [];
  const octets = Buffer.byteLength(texte, 'utf8');
  if (octets > LIMITE_PILE) erreurs.push(`La pile fait ${octets} octets, ${LIMITE_PILE} au plus.`);
  for (const [nom, motif] of Object.entries(INTERDITS)) if (motif.test(texte)) erreurs.push(`Interdit ici : ${nom}.`);
  for (const drapeau of DRAPEAUX_FERMES) if (!texte.includes(drapeau)) erreurs.push(`Il manque « ${drapeau} ».`);
  for (const [variable] of texte.matchAll(/\$\{RUNAX_PREPROD_(?:MOT_DE_PASSE_BASE|ACCES):?-[^}]*\}/g)) {
    erreurs.push(`Un secret ne porte pas de valeur par défaut : ${variable}.`);
  }

  const modele = /^x-node: &node\n((?: {2}.*\n)+)/m.exec(texte)?.[1] ?? '';
  const services = blocs(texte, 'services');
  if (services.length === 0) erreurs.push('La pile ne déclare aucun service.');
  for (const service of services) {
    const complet = service.texte.includes('<<: *node') ? `${modele}${service.texte}` : service.texte;
    // Le réseau de Traefik est partagé : un nom courant (app, web…) y détournerait les appels d'une autre application.
    if (!service.nom.startsWith('runax-')) erreurs.push(`${service.nom} : le nom doit commencer par runax-.`);
    for (const [quoi, motif] of [
      ['mem_limit', /^\s*mem_limit:/m],
      ['cpus', /^\s*cpus:/m],
      ['pids_limit', /^\s*pids_limit:/m],
      ['cap_drop: [ALL]', /^\s*cap_drop: \[ALL\]/m],
      ['no-new-privileges', /no-new-privileges:true/],
      ['traefik.enable', /traefik\.enable: '(true|false)'|labels: \*cache/],
    ]) {
      if (!motif.test(complet)) erreurs.push(`${service.nom} : il manque ${quoi}.`);
    }
    if (/^\s*- (type: bind|\.{0,2}\/)|volumes: \[['"]?[./]/m.test(service.texte)) {
      erreurs.push(`${service.nom} : aucun dossier du serveur n'est monté.`);
    }
    const reseaux =
      /^\s*networks: \[([^\]]*)\]/m
        .exec(service.texte)?.[1]
        .split(',')
        .map((r) => r.trim()) ?? [];
    if (reseaux.length === 0) erreurs.push(`${service.nom} : ses réseaux doivent être nommés.`);
    const public_ = reseaux.includes('traefik');
    if (public_ !== service.texte.includes("traefik.enable: 'true'")) {
      erreurs.push(`${service.nom} : seul un service montré par Traefik rejoint son réseau.`);
    }
    for (const [, routeur] of service.texte.matchAll(/traefik\.http\.routers\.([\w-]+)\.rule:/g)) {
      const suite = new RegExp(`routers\\.${routeur}\\.middlewares: (.*)`).exec(service.texte)?.[1] ?? '';
      if (!suite.includes('runax-preprod-acces'))
        erreurs.push(`${service.nom} : ${routeur} s'ouvre sans mot de passe.`);
      if (!suite.includes('runax-preprod-discret')) erreurs.push(`${service.nom} : ${routeur} se laisse indexer.`);
    }
  }
  const base = services.find((s) => s.nom === 'runax-base')?.texte ?? '';
  if (!/networks: \[interne\]/.test(base)) erreurs.push('runax-base : le réseau interne, et lui seul.');
  if (!/^ {2}interne: \{ internal: true \}/m.test(texte)) erreurs.push('Le réseau interne doit rester sans sortie.');
  return erreurs;
}

function motDePasseAuHasard() {
  const signes = Array.from({ length: 24 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return signes.match(/.{4}/g).join('-');
}

/**
 * Réglages de la pile, avec des secrets tirés au hasard. L'empreinte est au format {SHA} : Traefik l'accepte et, sans « $ »,
 * aucun outil ne la déforme. Elle ne protège que des mots de passe tirés ici, jamais un mot de passe choisi.
 */
export function reglagesServeur({ commit, hote, reseau, resolveur, utilisateur = 'runax' }) {
  const erreurs = [];
  const nom = (hote ?? '').toLowerCase().replace(/\.+$/, '');
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) erreurs.push('--commit attend le SHA complet, 40 caractères.');
  if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(nom) || isIP(nom) !== 0) {
    erreurs.push('--hote attend un nom de domaine complet, sans https:// ni adresse IP.');
  }
  if (nom === 'runax.ca' || nom === 'www.runax.ca') erreurs.push('--hote ne vise jamais runax.ca.');
  if (!/^[\w][\w.-]*$/.test(reseau ?? '')) erreurs.push('--reseau attend le nom du réseau Docker de Traefik.');
  if (!/^[\w][\w.-]*$/.test(resolveur ?? '')) erreurs.push('--resolveur attend le nom du résolveur de certificats.');
  if (!/^[a-z][a-z0-9-]*$/.test(utilisateur)) erreurs.push('--utilisateur attend des minuscules et des chiffres.');
  if (erreurs.length > 0) return { erreurs, variables: null, utilisateur, motDePasse: null };

  const motDePasse = motDePasseAuHasard();
  const empreinte = createHash('sha1').update(motDePasse).digest('base64');
  return {
    erreurs,
    utilisateur,
    motDePasse,
    variables: {
      RUNAX_PREPROD_COMMIT: commit,
      RUNAX_PREPROD_HOTE: nom,
      RUNAX_PREPROD_RESEAU: reseau,
      RUNAX_PREPROD_RESOLVEUR: resolveur,
      RUNAX_PREPROD_MOT_DE_PASSE_BASE: motDePasseAuHasard().replaceAll('-', ''),
      RUNAX_PREPROD_ACCES: `${utilisateur}:{SHA}${empreinte}`,
    },
  };
}
