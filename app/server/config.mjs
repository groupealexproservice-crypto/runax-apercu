// Configuration du serveur, uniquement par variables d'environnement.
// Aucune clé n'est écrite dans le code : voir app/.env.exemple.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ici = path.dirname(fileURLToPath(import.meta.url));
export const RACINE = path.resolve(ici, '..');
export const VERSION = JSON.parse(readFileSync(path.join(RACINE, 'package.json'), 'utf8')).version;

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
  let offres = [];
  try { offres = JSON.parse(readFileSync(path.join(RACINE, 'config', 'offres.json'), 'utf8')).offres || []; } catch { offres = []; }
  return {
    port,
    hote: env.HOST || '127.0.0.1',
    dossierDonnees: path.resolve(env.RUNAX_DONNEES || path.join(RACINE, 'donnees')),
    origine: (env.RUNAX_ORIGINE || `http://localhost:${port}`).replace(/\/$/, ''),
    cookieSecurise: env.RUNAX_COOKIE_SECURE === '1',
    originesApp: liste(env.RUNAX_ORIGINES_APP),
    admins: liste(env.RUNAX_ADMINS),
    coachs: liste(env.RUNAX_COACHS),
    domaineTest: (env.RUNAX_DOMAINE_TEST || 'exemple.test').toLowerCase(),
    carte: { tuiles, attribution, zoomMax: Number(env.RUNAX_TUILES_ZOOM_MAX || 19) },
    courriel: { mode: modeCourriel, cle: env.RESEND_API_KEY || '', expediteur: env.RUNAX_COURRIEL_EXPEDITEUR || '' },
    contact: env.RUNAX_CONTACT || 'info@runax.ca',
    stravaClub: /^https:\/\/www\.strava\.com\/clubs\//.test(env.RUNAX_STRAVA_CLUB || '') ? env.RUNAX_STRAVA_CLUB : '',
    boutique: {
      domaine: (env.RUNAX_SHOPIFY_DOMAINE || '').replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
      jeton: env.RUNAX_SHOPIFY_JETON_STOREFRONT || '',
      version: env.RUNAX_SHOPIFY_VERSION || '2025-01',
      apiUrl: env.RUNAX_SHOPIFY_API_URL || '',
    },
    offres,
    // Nom affiché du coach humain de l'offre payante (« Coaching avec Alex »).
    coachNom: String(env.RUNAX_COACH_NOM || 'Alex').trim().slice(0, 40) || 'Alex',
    // Assistant IA : actif seulement si la clé est fournie par variable d'environnement.
    ia: {
      cle: env.ANTHROPIC_API_KEY && env.RUNAX_IA_MODELE ? env.ANTHROPIC_API_KEY : '',
      modele: String(env.RUNAX_IA_MODELE || '').trim(),
      effort: ['low', 'medium', 'high'].includes(env.RUNAX_IA_EFFORT) ? env.RUNAX_IA_EFFORT : 'medium',
      baseUrl: env.ANTHROPIC_BASE_URL || '',
    },
  };
}

/** Origine (schéma + hôte) des tuiles, pour la politique de sécurité du contenu. */
export function origineTuiles(modele) {
  const u = new URL(modele.replace('{s}', 'a').replace('{z}', '0').replace('{x}', '0').replace('{y}', '0').replace('{r}', ''));
  return modele.includes('{s}') ? `${u.protocol}//*.${u.host.split('.').slice(1).join('.')}` : u.origin;
}
