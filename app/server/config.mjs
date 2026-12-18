// Configuration du serveur, uniquement par variables d'environnement.
// Aucune clé n'est écrite dans le code : voir app/.env.exemple.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { lireCle } from './chiffrement.mjs';
import { fournisseurs } from './routes-connexions.mjs';
import { facteurs } from './second-facteur.mjs';
import { nomCoach } from './formules.mjs';

export { FORMULES, FORMULES_ANCIENNES, COACH_NOM_DEFAUT, nomCoach } from './formules.mjs';

const ici = path.dirname(fileURLToPath(import.meta.url));
export const RACINE = path.resolve(ici, '..');
export const VERSION = JSON.parse(readFileSync(path.join(RACINE, 'package.json'), 'utf8')).version;

const entierPositif = (v, defaut) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : defaut);
const nombrePositif = (v, defaut) => (Number.isFinite(Number(v)) && Number(v) > 0 && v !== '' && v != null ? Number(v) : defaut);
const liste = (v) => (v || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);

export function lireConfig(env = process.env) {
  const port = Number(env.PORT || 8080);
  const tuiles = env.RUNAX_TUILES_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const attribution = env.RUNAX_TUILES_ATTRIBUTION
    || (tuiles.includes('tile.openstreetmap.org') ? '© OpenStreetMap contributors' : '');
  if (!attribution) throw new Error('RUNAX_TUILES_ATTRIBUTION est obligatoire avec un autre fournisseur de tuiles que OpenStreetMap.');
  if (!/^https?:\/\//.test(tuiles) || !tuiles.includes('{z}') || !tuiles.includes('{x}') || !tuiles.includes('{y}')) {
    throw new Error('RUNAX_TUILES_URL doit être une adresse http(s) contenant {z}, {x} et {y}.');
  }
  const modeCourriel = env.RUNAX_COURRIEL_MODE || 'console';
  if (!['console', 'resend'].includes(modeCourriel)) throw new Error('RUNAX_COURRIEL_MODE : « console » ou « resend ».');
  if (modeCourriel === 'resend' && (!env.RESEND_API_KEY || !env.RUNAX_COURRIEL_EXPEDITEUR)) {
    throw new Error('Le mode « resend » demande RESEND_API_KEY et RUNAX_COURRIEL_EXPEDITEUR.');
  }
  // Garde de démarrage : en production (origine https, ou RUNAX_ENV=production), refuser les réglages d'exemple
  // qui laisseraient fuiter des jetons (courriels écrits dans la sortie du serveur) ou des cookies sans Secure.
  const production = env.NODE_ENV === 'production' || env.RUNAX_ENV === 'production';
  const totp = facteurs(env);
  const enLigne = /^https:\/\//i.test(env.RUNAX_ORIGINE || '') || env.RUNAX_ENV === 'production';
  // RUNAX_SANS_GARDE_DEMARRAGE=1 : réservé aux tests automatisés (origine https simulée) ; jamais en ligne.
  if (enLigne && env.RUNAX_SANS_GARDE_DEMARRAGE !== '1') {
    if (env.RUNAX_COOKIE_SECURE !== '1') throw new Error('En ligne (origine https ou RUNAX_ENV=production), RUNAX_COOKIE_SECURE=1 est obligatoire.');
    if (modeCourriel !== 'resend') throw new Error('En ligne, RUNAX_COURRIEL_MODE=resend est obligatoire : le mode console écrirait les liens de compte dans les journaux.');
  }
  if (env.NODE_ENV === 'production' || env.RUNAX_ENV === 'production') {
    if (!env.RUNAX_ORIGINE?.startsWith('https://') || new URL(env.RUNAX_ORIGINE).origin !== env.RUNAX_ORIGINE.replace(/\/$/, '') ||
        env.RUNAX_SANS_GARDE_DEMARRAGE === '1' || !env.RUNAX_DONNEES) {
      throw new Error('Production : origine HTTPS, garde de démarrage et dossier de données explicite requis.');
    }
  }
  const lienHttps = (u) => (/^https:\/\/[^\s"'<>]+$/.test(String(u || '')) ? String(u) : null);
  const skus = {
    personnalise: env.BENEX_SKU_COACHING_35?.trim() || '',
    plan: env.RUNAX_SKU_COACHING_PLAN || '',
    suivi: env.RUNAX_SKU_COACHING_SUIVI || env.RUNAX_SKU_COACHING_1 || '',
    complet: env.RUNAX_SKU_COACHING_COMPLET || env.RUNAX_SKU_COACHING_2 || '',
  };
  const actifs = Object.values(skus).filter(Boolean);
  if (actifs.length !== new Set(actifs).size) throw new Error('Chaque formule doit avoir un SKU distinct.');
  if (production && [...liste(env.RUNAX_ADMINS), ...liste(env.RUNAX_COACHS)].some(c => !totp.has(c))) {
    throw new Error('Chaque compte équipe doit disposer d’un second facteur en production.');
  }
  let offres = [];
  let mentionTaxes = 'taxes applicables en sus';
  try {
    const f = JSON.parse(readFileSync(path.join(RACINE, 'config', 'offres.json'), 'utf8'));
    offres = f.offres || [];
    if (f.mentionTaxes) mentionTaxes = String(f.mentionTaxes);
  } catch { offres = []; }
  return {
    port, production, totp,
    boutiqueActive: !production && env.BENEX_BOUTIQUE_TEST === '1',
    hote: env.HOST || '127.0.0.1',
    dossierDonnees: path.resolve(env.RUNAX_DONNEES || path.join(RACINE, 'donnees')),
    origine: (env.RUNAX_ORIGINE || `http://localhost:${port}`).replace(/\/$/, ''),
    cookieSecurise: env.RUNAX_COOKIE_SECURE === '1',
    // Inscription « discrète » : même réponse que l'adresse soit libre ou déjà prise, aucune session ouverte à l'inscription
    // (le membre se connecte après avoir confirmé). Désactivée par défaut tant que l'interface ne gère pas cet écran.
    inscriptionDiscrete: production || env.RUNAX_INSCRIPTION_DISCRETE === '1',
    originesApp: liste(env.RUNAX_ORIGINES_APP),
    admins: liste(env.RUNAX_ADMINS),
    coachs: liste(env.RUNAX_COACHS),
    // Limites anti-abus par adresse IP (en plus des 5 essais par courriel sur 15 min à la connexion).
    limites: {
      inscriptionsHeure: entierPositif(env.RUNAX_LIMITE_INSCRIPTIONS_HEURE, 20),
      echecsConnexionIp: entierPositif(env.RUNAX_LIMITE_ECHECS_IP, 30),
      oublisHeure: entierPositif(env.RUNAX_LIMITE_OUBLIS_HEURE, 10),
    },
    // Derrière un proxy de confiance (hébergeur), l'adresse du client vient de X-Forwarded-For.
    proxyDeConfiance: env.RUNAX_PROXY_DE_CONFIANCE === '1',
    domaineTest: (env.RUNAX_DOMAINE_TEST || 'exemple.test').toLowerCase(),
    carte: { tuiles, attribution, zoomMax: Number(env.RUNAX_TUILES_ZOOM_MAX || 19) },
    courriel: { mode: modeCourriel, cle: env.RESEND_API_KEY || '', expediteur: env.RUNAX_COURRIEL_EXPEDITEUR || '', url: env.RUNAX_RESEND_URL || 'https://api.resend.com/emails' },
    contact: env.RUNAX_CONTACT || 'contact@runax.ca',
    stravaClub: /^https:\/\/www\.strava\.com\/clubs\//.test(env.RUNAX_STRAVA_CLUB || '') ? env.RUNAX_STRAVA_CLUB : '',
    boutique: {
      domaine: (env.RUNAX_SHOPIFY_DOMAINE || '').replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
      jeton: env.RUNAX_SHOPIFY_JETON_STOREFRONT || '',
      version: env.RUNAX_SHOPIFY_VERSION || '2025-01',
      apiUrl: env.RUNAX_SHOPIFY_API_URL || '',
    },
    offres,
    mentionTaxes,
    // Nom affiché du coach de l'offre payante. Alex est l'assistant IA de BENEX ATHLETIC : il n'est jamais
    // présenté comme un coach humain. Un nom contenant « Alex » est donc refusé (repli « Coach BENEX ATHLETIC »).
    coachNom: nomCoach(env.RUNAX_COACH_NOM),
    // Paiement du coaching par la boutique Shopify : secret des webhooks et SKU des trois formules
    // (Plan, Suivi avancé, Complet). RUNAX_SKU_COACHING_1 et _2 restent lus pour Suivi avancé et Complet.
    paiement: {
      secretShopify: env.RUNAX_SHOPIFY_WEBHOOK_SECRET || '',
      // Domaine interne de la boutique (xxx.myshopify.com). S'il est fourni, tout webhook d'une autre boutique est refusé.
      domaineBoutiqueInterne: (env.RUNAX_SHOPIFY_DOMAINE_INTERNE || '').trim().toLowerCase(),
      skus,
      coachCourriel: (env.RUNAX_COACH_COURRIEL || '').trim().toLowerCase(),
      // Pages produit de la boutique existante (aucune boutique créée par l'application).
      liens: {
        personnalise: lienHttps(env.BENEX_URL_COACHING_35),
        plan: lienHttps(env.RUNAX_URL_COACHING_PLAN),
        suivi: lienHttps(env.RUNAX_URL_COACHING_SUIVI || env.RUNAX_URL_COACHING_1),
        complet: lienHttps(env.RUNAX_URL_COACHING_COMPLET || env.RUNAX_URL_COACHING_2),
      },
    },
    // Connexions OAuth (Strava, agenda Google) : identifiants d'application et clé de chiffrement des jetons.
    connexions: { cle: lireCle(env.RUNAX_CLE_CHIFFREMENT || ''), cles: [lireCle(env.RUNAX_CLE_CHIFFREMENT || ''), lireCle(env.RUNAX_CLE_CHIFFREMENT_ANCIENNE || '')].filter(Boolean), fournisseurs: fournisseurs(env) },
    // Chronométreur partenaire : jeton d'import des passages (compétition en direct).
    chrono: { jeton: env.RUNAX_CHRONO_JETON || '' },
    // Assistant IA : actif seulement si la clé est fournie par variable d'environnement.
    ia: {
      cle: env.ANTHROPIC_API_KEY && env.RUNAX_IA_MODELE ? env.ANTHROPIC_API_KEY : '',
      modele: String(env.RUNAX_IA_MODELE || '').trim(),
      effort: ['low', 'medium', 'high'].includes(env.RUNAX_IA_EFFORT) ? env.RUNAX_IA_EFFORT : 'medium',
      baseUrl: env.ANTHROPIC_BASE_URL || '',
      // Plafond de coût (dollars US par mois, toute l'application) : décision du fondateur, 1 $ US.
      plafondUsd: nombrePositif(env.RUNAX_IA_PLAFOND_USD, 1),
      // Tarifs en dollars US par million de jetons. À DÉFAUT, tarifs majorants par hypothèse (pas des tarifs publiés) :
      // à remplacer par le tarif réel du modèle choisi.
      prixEntreeUsdMtok: nombrePositif(env.RUNAX_IA_PRIX_ENTREE_USD_MTOK, 15),
      prixSortieUsdMtok: nombrePositif(env.RUNAX_IA_PRIX_SORTIE_USD_MTOK, 75),
      prixParDefaut: !(env.RUNAX_IA_PRIX_ENTREE_USD_MTOK && env.RUNAX_IA_PRIX_SORTIE_USD_MTOK),
      maxAppelsMembreMois: entierPositif(env.RUNAX_IA_MAX_APPELS_MEMBRE_MOIS, 4),
      maxJetonsSortie: entierPositif(env.RUNAX_IA_MAX_JETONS_SORTIE, 800),
      maxIterations: entierPositif(env.RUNAX_IA_MAX_ITERATIONS, 3),
    },
  };
}

/** Origine (schéma + hôte) des tuiles, pour la politique de sécurité du contenu. */
export function origineTuiles(modele) {
  const u = new URL(modele.replace('{s}', 'a').replace('{z}', '0').replace('{x}', '0').replace('{y}', '0').replace('{r}', ''));
  return modele.includes('{s}') ? `${u.protocol}//*.${u.host.split('.').slice(1).join('.')}` : u.origin;
}
